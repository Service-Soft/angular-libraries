import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, InputSignal, LOCALE_ID, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFileUtilities,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzFilingLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { EBilanzContentModel, EBilanzExporterModel, EBilanzFilingModel, EBilanzStateModel } from 'zibri-contract';

import { EBilanzActionReasonComponent } from './e-bilanz-action-reason.component';
import { EBilanzActionView } from './e-bilanz-action-view.model';
import { EBilanzDownloadsComponent } from './e-bilanz-downloads.component';
import { EBilanzExporterView } from './e-bilanz-exporter-view.model';
import { EBilanzManualFilingDialogData } from './e-bilanz-manual-filing-dialog-data.model';
import { EBilanzManualFilingDialogComponent } from './e-bilanz-manual-filing-dialog.component';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The step that files the latest preparation of an E-Bilanz, in one of two ways, each only once the user presses its
 * button: sends it for real after confirming exactly what is sent, which is only possible after an accepted test of the
 * same content, or downloads it with each exporter of the api and records it as filed by hand with its protocol, which
 * needs no test. A button that can't be used is disabled with why and how to enable it, like while the app can't send
 * it. With `canPrepare` it shows the downloads, with `canTransmit` the others. What happened is emitted on `outcome`.
 * Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-filing',
    templateUrl: './e-bilanz-filing.component.html',
    imports: [ButtonComponent, EBilanzActionReasonComponent, EBilanzDownloadsComponent, HeadingComponent],
    host: { class: 'grid gap-4' }
})
export class EBilanzFilingComponent {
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
     * What the fiscal year is called, like '2025'.
     */
    readonly fiscalYearLabel: InputSignal<string> = input.required<string>();

    /**
     * The first and the last day of the fiscal year, formatted.
     */
    readonly period: InputSignal<string> = input.required<string>();

    /**
     * Whether the user may download the E-Bilanz.
     */
    readonly canPrepare: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user may send it and record it as filed by hand.
     */
    readonly canTransmit: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether to say that sending needs the certificate as well, to a user who uploads it.
     */
    readonly certificateMissing: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the headings of the two ways.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * Emits what a transmission or a filing by hand was answered with.
     */
    readonly outcome: OutputEmitterRef<EBilanzOutcome> = output<EBilanzOutcome>();

    /**
     * The texts of filing the E-Bilanz.
     */
    protected readonly labels: EBilanzFilingLabels = this.config.labels.filing;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.bookkeepingConfig.labels.common;

    private readonly preparation: Signal<EBilanzFilingModel | undefined> = computed(() => {
        return EBilanzViewUtilities.findPreparation(this.state());
    });

    private readonly acceptedTest: Signal<EBilanzFilingModel | undefined> = computed(() => {
        const preparation: EBilanzFilingModel | undefined = this.preparation();
        return preparation == undefined ? undefined : EBilanzViewUtilities.findAcceptedTest(this.state(), preparation);
    });

    private readonly preparationReason: Signal<string | undefined> = computed(() => {
        return EBilanzViewUtilities.findPreparationReason(this.state(), this.config.labels);
    });

    /**
     * The exporters of the api, each with its button.
     */
    protected readonly exporters: Signal<EBilanzExporterView[]> = computed(() => this.state().exporters.map(exporter => ({
        exporter,
        label: this.labels.exportAs(exporter.name.toLocaleUpperCase(this.locale), exporter.fileExtension)
    })));

    /**
     * Whether a file is downloading or something is sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * Whether sending for real is disabled, and why: while the app can't send it, it can't be filed, while a
     * transmission runs or one for real may have been sent, and until a test of the same content was accepted.
     */
    protected readonly transmitAction: Signal<EBilanzActionView> = computed(() => {
        const untested: string | undefined = this.acceptedTest() == undefined ? this.labels.untestedReason : undefined;
        const transmitterReason: string | undefined = EBilanzViewUtilities.findTransmitterReason(
            this.state(),
            this.config.labels,
            this.certificateMissing()
        );
        const reason: string | undefined = transmitterReason
            ?? this.preparationReason()
            ?? EBilanzViewUtilities.findTransmissionReason(this.state(), false, this.config.labels)
            ?? untested;
        return this.toAction(reason, 'transmit');
    });

    /**
     * Whether the downloads are disabled, and why. A filed E-Bilanz still downloads. Without an exporter, a single
     * disabled button says why.
     */
    protected readonly exportAction: Signal<EBilanzActionView> = computed(() => {
        const preparation: EBilanzFilingModel | undefined = this.preparation();
        const reason: string | undefined = !this.state().exporters.length
            ? this.labels.noExporters
            : preparation == undefined
                ? this.config.labels.common.notPreparedReason
                : this.state().preparationCurrent ? undefined : this.config.labels.common.outdatedReason;
        return this.toAction(reason, 'export');
    });

    /**
     * Whether recording a filing by hand is disabled, and why: it needs no test, but waits while a transmission runs,
     * which the api refuses it during.
     */
    protected readonly manualFilingAction: Signal<EBilanzActionView> = computed(() => {
        const running: string | undefined = EBilanzViewUtilities.findRunningTransmission(this.state()) == undefined
            ? undefined
            : this.labels.runningReason;
        return this.toAction(this.preparationReason() ?? running, 'manual-filing');
    });

    /**
     * Whether the last download failed.
     */
    protected readonly downloadFailed: WritableSignal<boolean> = signal(false);

    /**
     * Downloads the latest preparation with an exporter, and saves it.
     * @param exporter - The exporter.
     */
    protected async downloadExport(exporter: EBilanzExporterModel): Promise<void> {
        this.sending.set(true);
        this.downloadFailed.set(false);
        try {
            BookkeepingFileUtilities.save(await this.eBilanzService.resolveExport(this.state().fiscalYearId, exporter));
        }
        catch (error) {
            // a failed request is the answer to the download, anything else a mistake for the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.downloadFailed.set(true);
        }
        finally {
            this.sending.set(false);
        }
    }

    /**
     * Starts sending the latest preparation for real, once the user confirmed what is sent and that it is final, which
     * the api sends in the background. The E-Bilanz shows its result once it has one. Nothing is sent when they cancel.
     */
    protected async transmit(): Promise<void> {
        const question: ConfirmDialogData | undefined = this.resolveTransmissionQuestion();
        if (question == undefined) {
            return;
        }
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, question).closed;
        if (confirmed !== true) {
            return;
        }
        this.sending.set(true);
        try {
            // the api asks for the second factor of the user, which the interceptor of the auth of the app asks for
            await this.eBilanzService.transmit(this.state().fiscalYearId);
            this.outcome.emit({ kind: 'announcement', message: this.labels.sendingStarted, messages: [], recorded: true });
        }
        catch (error) {
            // a refusal of the api is the answer, like without a certificate, or a second factor the user didn't give.
            // Anything else is a mistake, which goes on to the error handler.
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

    /**
     * Asks for the protocol of a filing by hand, and records it once the user confirms with one.
     */
    protected async recordManualFiling(): Promise<void> {
        const data: EBilanzManualFilingDialogData = { fiscalYearId: this.state().fiscalYearId };
        const filing: EBilanzFilingModel | undefined = await this.dialogService
            .open<EBilanzFilingModel>(EBilanzManualFilingDialogComponent, data)
            .closed;
        if (filing == undefined) {
            return;
        }
        this.outcome.emit({ kind: 'announcement', message: this.labels.manuallyFiled, messages: [], recorded: true });
    }

    // what is sent, from the content of the latest preparation, which is what the api sends.
    private resolveTransmissionQuestion(): ConfirmDialogData | undefined {
        const content: EBilanzContentModel | null = this.state().content;
        const preparation: EBilanzFilingModel | undefined = this.preparation();
        const test: EBilanzFilingModel | undefined = this.acceptedTest();
        if (content == undefined || preparation == undefined || test == undefined) {
            return undefined;
        }
        const accountingStandard: string = EBilanzViewUtilities.isAccountingStandard(content.accountingStandard)
            ? this.config.labels.common.accountingStandards[content.accountingStandard]
            : content.accountingStandard;
        return {
            title: this.labels.transmissionTitle(this.fiscalYearLabel()),
            paragraphs: [
                this.labels.transmissionContent(
                    content.company.name,
                    content.company.taxNumber,
                    this.period(),
                    this.formatMoment(preparation.createdAt)
                ),
                this.labels.transmissionStatement(content.positions.length, content.taxonomyVersion, accountingStandard),
                this.labels.transmissionTest(this.formatMoment(test.createdAt), test.ticket ?? ''),
                this.labels.transmissionFinal
            ],
            confirmButtonLabel: this.labels.confirmTransmission,
            cancelButtonLabel: this.commonLabels.cancel,
            confirmButtonColor: 'error'
        };
    }

    private toAction(reason: string | undefined, name: string): EBilanzActionView {
        return { disabled: this.sending() || reason != undefined, reason, reasonId: `${this.idPrefix()}-${name}-reason` };
    }

    private formatMoment(moment: string): string {
        return BookkeepingDayUtilities.formatMoment(new Date(moment), this.bookkeepingConfig.dateFormat, this.locale);
    }
}