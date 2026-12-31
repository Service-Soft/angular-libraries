import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, InputSignal, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzFilingLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { EBilanzStateModel } from 'zibri-contract';

import { EBilanzOutcome } from './e-bilanz-outcome.model';

/**
 * Records the E-Bilanz of a fiscal year as filed elsewhere, like one a tax advisor or another program filed before the
 * books were kept here, which nothing prepares here then. Only shown with `apiRecordsFiledElsewhere` of the config, to a
 * user who may send it, while the E-Bilanz has no records, which the api refuses it after. What happened is emitted on
 * `outcome`. Only used by the E-Bilanz, in its first step.
 */
@Component({
    selector: 'ngx-e-bilanz-filed-elsewhere',
    templateUrl: './e-bilanz-filed-elsewhere.component.html',
    imports: [ButtonComponent, HeadingComponent]
})
export class EBilanzFiledElsewhereComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly dialogService: DialogService = inject(DialogService);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * Whether the user may send it, which recording it as filed elsewhere needs.
     */
    readonly canTransmit: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits what recording it was answered with.
     */
    readonly outcome: OutputEmitterRef<EBilanzOutcome> = output<EBilanzOutcome>();

    /**
     * The texts of filing the E-Bilanz.
     */
    protected readonly labels: EBilanzFilingLabels = this.config.labels.filing;

    private readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;

    /**
     * Whether it shows: with an api that records it, to a user who may, while the E-Bilanz has no records.
     */
    protected readonly isShown: Signal<boolean> = computed(() => {
        return this.config.apiRecordsFiledElsewhere && this.canTransmit() && !this.state().filings.length;
    });

    /**
     * Whether the request is being sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * Records it as filed elsewhere, once the user confirmed it. Nothing is recorded when they cancel.
     */
    protected async record(): Promise<void> {
        const question: ConfirmDialogData = {
            title: this.labels.filedElsewhereTitle,
            paragraphs: [this.labels.filedElsewhereConsequence],
            confirmButtonLabel: this.labels.filedElsewhere,
            cancelButtonLabel: this.commonLabels.cancel
        };
        if (!await this.dialogService.confirm(ConfirmDialogComponent, question)) {
            return;
        }
        this.sending.set(true);
        try {
            await this.eBilanzService.recordFiledElsewhere(this.state().fiscalYearId);
            this.outcome.emit({ kind: 'announcement', message: this.labels.filedElsewhereRecorded, messages: [], recorded: true });
        }
        catch (error) {
            // a refusal of the api is the answer, like once the E-Bilanz has records. Anything else is a mistake, which
            // goes on to the error handler.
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