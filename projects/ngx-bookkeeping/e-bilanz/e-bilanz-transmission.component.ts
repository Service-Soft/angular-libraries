import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, InputSignal, LOCALE_ID, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzFilingLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { SpinnerComponent } from '@service-soft/ui/spinner';
import { EBilanzFilingModel, EBilanzStateModel, EBilanzTransmissionModel } from 'zibri-contract';

import { EBilanzManualFilingDialogData } from './e-bilanz-manual-filing-dialog-data.model';
import { EBilanzManualFilingDialogComponent } from './e-bilanz-manual-filing-dialog.component';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzUnsettledListComponent } from './e-bilanz-unsettled-list.component';
import { EBilanzUnsettledView } from './e-bilanz-unsettled-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * Where the transmissions of an E-Bilanz stand, above its steps: that one is being sent right now, which can take
 * minutes, and a warning about each one whose result is not known, as it may have reached the tax administration. The
 * user checks that in ELSTER and then, with `canTransmit`, marks the E-Bilanz as filed by hand, or confirms that ELSTER
 * didn't receive it after a question saying what that means. Until then, no transmission of its kind is sent. What
 * happened is emitted on `outcome`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-transmission',
    templateUrl: './e-bilanz-transmission.component.html',
    imports: [ButtonComponent, CalloutComponent, EBilanzUnsettledListComponent, SpinnerComponent],
    host: { class: 'grid gap-2 empty:hidden' }
})
export class EBilanzTransmissionComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly bookkeepingConfig: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * Whether the user may settle a transmission whose result is not known.
     */
    readonly canTransmit: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits what settling a transmission was answered with.
     */
    readonly outcome: OutputEmitterRef<EBilanzOutcome> = output<EBilanzOutcome>();

    /**
     * The texts of filing the E-Bilanz.
     */
    protected readonly labels: EBilanzFilingLabels = this.config.labels.filing;

    private readonly commonLabels: BookkeepingCommonLabels = this.bookkeepingConfig.labels.common;

    /**
     * The transmission being sent right now, or undefined for none.
     */
    protected readonly running: Signal<EBilanzTransmissionModel | undefined> = computed(() => {
        return EBilanzViewUtilities.findRunningTransmission(this.state());
    });

    /**
     * Each transmission whose result is not known, as the warning names it.
     */
    protected readonly unsettled: Signal<EBilanzUnsettledView[]> = computed(() => {
        return EBilanzViewUtilities.findUnsettledTransmissions(this.state()).map(transmission => {
            const moment: string = BookkeepingDayUtilities.formatMoment(
                new Date(transmission.startedAt),
                this.bookkeepingConfig.dateFormat,
                this.locale
            );
            return {
                id: transmission.id,
                text: transmission.test ? this.labels.unsettledTest(moment) : this.labels.unsettledTransmission(moment),
                details: transmission.result == undefined ? [] : EBilanzViewUtilities.getErrorParagraphs(transmission.result)
            };
        });
    });

    /**
     * Whether the warning offers to mark the E-Bilanz as filed by hand: for a transmission for real, which is what files
     * it, while the latest preparation can be marked as filed.
     */
    protected readonly canFileByHand: Signal<boolean> = computed(() => {
        const state: EBilanzStateModel = this.state();
        return EBilanzViewUtilities.findUnsettledTransmissions(state).some(transmission => !transmission.test)
            && EBilanzViewUtilities.findPreparationReason(state, this.config.labels) == undefined;
    });

    /**
     * Whether a request settling a transmission is being sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * Asks for the protocol of the filing by hand, like the last step, and records it once the user confirms with one.
     */
    protected async recordManualFiling(): Promise<void> {
        const data: EBilanzManualFilingDialogData = { fiscalYearId: this.state().fiscalYearId };
        const filing: EBilanzFilingModel | undefined = await this.dialogService
            .open<EBilanzFilingModel>(EBilanzManualFilingDialogComponent, data)
            .closed;
        if (filing != undefined) {
            this.outcome.emit({ kind: 'announcement', message: this.labels.manuallyFiled, messages: [], recorded: true });
        }
    }

    /**
     * Confirms that ELSTER didn't receive the transmissions whose result is not known, once the user answered the
     * question saying what that means. Nothing is sent when they cancel.
     */
    protected async recordNotReceived(): Promise<void> {
        const question: ConfirmDialogData = {
            title: this.labels.notReceivedTitle,
            paragraphs: [this.labels.notReceivedText, this.labels.notReceivedConsequence],
            confirmButtonLabel: this.labels.confirmNotReceived,
            cancelButtonLabel: this.commonLabels.cancel,
            confirmButtonColor: 'error'
        };
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, question).closed;
        if (confirmed !== true) {
            return;
        }
        this.sending.set(true);
        try {
            // the api asks for the second factor of the user, which the interceptor of the auth of the app asks for
            await this.eBilanzService.recordNotReceived(this.state().fiscalYearId);
            this.outcome.emit({ kind: 'announcement', message: this.labels.notReceivedRecorded, messages: [], recorded: true });
        }
        catch (error) {
            // a refusal of the api is the answer, like a second factor the user didn't give. Anything else is a mistake,
            // which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            const message: string = ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed;
            this.outcome.emit({ kind: 'error', message, messages: [], recorded: false });
        }
        finally {
            this.sending.set(false);
        }
    }
}