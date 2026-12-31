import { HttpErrorResponse } from '@angular/common/http';
import { Component,
    computed,
    ErrorHandler,
    inject,
    input,
    InputSignal,
    linkedSignal,
    LOCALE_ID,
    output,
    OutputEmitterRef,
    Signal,
    signal,
    WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFileUtilities,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzFilingLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityActionWithForm } from '@service-soft/ngx-entity/entity';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel, HeadingUtilities } from '@service-soft/ui/heading';
import { StepComponent, StepperComponent } from '@service-soft/ui/stepper';
import { EBilanzContentModel,
    EBilanzExporterModel,
    EBilanzFilingModel,
    EBilanzCertificateSettingsModel,
    EBilanzFindingModel,
    EBilanzPreparationInputModel,
    EBilanzStateModel,
    EBilanzTransmissionStatus } from 'zibri-contract';

import { EBilanzActionReasonComponent } from './e-bilanz-action-reason.component';
import { EBilanzActionView } from './e-bilanz-action-view.model';
import { EBilanzDownloadsComponent } from './e-bilanz-downloads.component';
import { EBilanzExporterView } from './e-bilanz-exporter-view.model';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzStepStatusView } from './e-bilanz-step-status-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

// the status of the test below its button, in the color of what it says, which its words say as well
const STATUS_CLASSES: Record<'neutral' | 'error', string> = {
    neutral: 'text-body-sm text-on-surface-variant empty:hidden',
    error: 'text-body-sm text-error empty:hidden'
};

// the steps of sending it, by their index
const CERTIFICATE_STEP: number = 0;
const TEST_STEP: number = 1;
const TRANSMISSION_STEP: number = 2;

/**
 * The step that files the E-Bilanz as the details hold it, in one of two ways, each only once the user presses its
 * button: sends it as a test, and then for real after confirming exactly what is sent, which is only possible after an
 * accepted test of the same content, or downloads it with each exporter of the api and records it as filed by hand
 * with its protocol, which needs no test. Sending it as a test, downloading it and recording it as filed by hand
 * prepare it first, unless the latest preparation is what the details hold and the books state now: the preparation is
 * archived, and is what is sent. A button that can't be used is disabled with why and how to enable it, like while the
 * E-Bilanz needs something, or the app can't send it. Sending it is steps that the state moves on: the ELSTER
 * certificate, projected, the test, and sending it for real, of which only the one to do shows; the user may go back to
 * a done one. The test says when it needs to be sent again or was refused. With `canPrepare` it shows the downloads and
 * prepares, with `canTransmit` the others. A preparation emits on `prepared`, what happened on `outcome`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-filing',
    templateUrl: './e-bilanz-filing.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        EBilanzActionReasonComponent,
        EBilanzDownloadsComponent,
        HeadingComponent,
        StepComponent,
        StepperComponent
    ],
    // the form of a filing by hand is a dialog of the filing
    providers: [EntityActionService],
    host: { class: 'grid gap-4' }
})
export class EBilanzFilingComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly bookkeepingConfig: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly actionService: EntityActionService = inject(EntityActionService);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * Whether a certificate is uploaded, undefined while it loads. Once the certificate or its PIN was saved, the step
     * to do shows.
     */
    readonly certificate: InputSignal<EBilanzCertificateSettingsModel | undefined> = input<EBilanzCertificateSettingsModel>();

    /**
     * What a preparation sends now, undefined while the details are incomplete.
     */
    readonly preparationInput: InputSignal<EBilanzPreparationInputModel | undefined>
        = input.required<EBilanzPreparationInputModel | undefined>();

    /**
     * What the E-Bilanz needs, as the preview of the details states it.
     */
    readonly findings: InputSignal<EBilanzFindingModel[]> = input.required<EBilanzFindingModel[]>();

    /**
     * Whether the preview of the details is loading, whose findings aren't known until then.
     */
    readonly previewPending: InputSignal<boolean> = input.required<boolean>();

    /**
     * What the fiscal year is called, like '2025'.
     */
    readonly fiscalYearLabel: InputSignal<string> = input.required<string>();

    /**
     * The first and the last day of the fiscal year, formatted.
     */
    readonly period: InputSignal<string> = input.required<string>();

    /**
     * Whether the user may prepare and download the E-Bilanz.
     */
    readonly canPrepare: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user may send it and record it as filed by hand.
     */
    readonly canTransmit: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the headings of the two ways.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * Emits once the E-Bilanz was prepared, before what prepared it is sent.
     */
    readonly prepared: OutputEmitterRef<void> = output<void>();

    /**
     * Emits what a preparation, a transmission or a filing by hand was answered with.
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

    // whether the latest preparation is what the details hold, so nothing is prepared before it is sent
    private readonly preparedAsEntered: Signal<boolean> = computed(() => {
        const preparationInput: EBilanzPreparationInputModel | undefined = this.preparationInput();
        return preparationInput != undefined && EBilanzViewUtilities.isPreparedAs(this.state(), preparationInput);
    });

    private readonly acceptedTest: Signal<EBilanzFilingModel | undefined> = computed(() => {
        const preparation: EBilanzFilingModel | undefined = this.preparation();
        return preparation == undefined || !this.preparedAsEntered()
            ? undefined
            : EBilanzViewUtilities.findAcceptedTest(this.state(), preparation);
    });

    // why the E-Bilanz as the details hold it can't be prepared or taken as prepared, which every way needs: incomplete
    // details, a preview not loaded yet or with findings, and a user who may not prepare it while it needs preparing
    private readonly readinessReason: Signal<string | undefined> = computed(() => {
        if (this.preparationInput() == undefined) {
            return this.config.labels.common.detailsMissing;
        }
        if (this.previewPending()) {
            return this.config.labels.review.previewPending;
        }
        if (this.findings().length) {
            return this.config.labels.preparation.previewHasFindings;
        }
        if (this.preparedAsEntered() || this.canPrepare()) {
            return undefined;
        }
        return this.preparation() == undefined ? this.config.labels.common.notPreparedReason : this.config.labels.common.outdatedReason;
    });

    // a preparation that is filed is sent or recorded again by nothing, until the details or the books change
    private readonly filedReason: Signal<string | undefined> = computed(() => {
        const preparation: EBilanzFilingModel | undefined = this.preparation();
        return this.preparedAsEntered() && preparation != undefined && EBilanzViewUtilities.isFiled(this.state(), preparation)
            ? this.labels.filedReason
            : undefined;
    });

    /**
     * Whether the api has a transmitter, without which it is only filed by hand.
     */
    protected readonly transmitterRegistered: Signal<boolean> = computed(() => this.state().transmitterRegistered);

    /**
     * Whether the part that sends it shows: to a user who may send it, with a transmitter.
     */
    protected readonly sends: Signal<boolean> = computed(() => this.canTransmit() && this.transmitterRegistered());

    /**
     * The name of the first step of sending it, the ELSTER certificate.
     */
    protected readonly certificateStep: string = this.config.labels.certificate.certificate;

    /**
     * The level of the heading of the step of sending it that shows, below the one of the part that sends it.
     */
    protected readonly stepLevel: Signal<HeadingLevel> = computed(() => HeadingUtilities.resolveSubLevel(this.headingLevel()));

    /**
     * The step of sending it that is to do: uploading the certificate, then sending it as a test until a test of the
     * content the details hold was accepted, then sending it for real. The user may go back to a done one, not beyond.
     */
    protected readonly sendProgress: Signal<number> = computed(() => {
        if (!this.state().transmitterConfigured) {
            return CERTIFICATE_STEP;
        }
        return this.acceptedTest() == undefined ? TEST_STEP : TRANSMISSION_STEP;
    });

    /**
     * The step of sending it that shows: the one to do, or a done one the user went back to, until the one to do changes
     * or the certificate or its PIN was saved there.
     */
    protected readonly sendStep: WritableSignal<number> = linkedSignal({
        source: () => ({ progress: this.sendProgress(), certificate: this.certificate() }),
        computation: ({ progress }) => progress
    });

    /**
     * The exporters of the api, each with its button.
     */
    protected readonly exporters: Signal<EBilanzExporterView[]> = computed(() => this.state().exporters.map(exporter => ({
        exporter,
        label: this.labels.exportAs(exporter.name.toLocaleUpperCase(this.locale), exporter.fileExtension)
    })));

    /**
     * Whether something is being prepared, downloaded or sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * Whether sending as a test is disabled, and why.
     */
    protected readonly testAction: Signal<EBilanzActionView> = computed(() => {
        const reason: string | undefined = this.readinessReason()
            ?? this.filedReason()
            ?? EBilanzViewUtilities.findTransmissionReason(this.state(), true, this.config.labels);
        return this.toAction(reason, 'test');
    });

    /**
     * Whether sending for real is disabled, and why. Its step only shows once a test of the content the details hold
     * was accepted.
     */
    protected readonly transmitAction: Signal<EBilanzActionView> = computed(() => {
        const reason: string | undefined = this.readinessReason()
            ?? this.filedReason()
            ?? EBilanzViewUtilities.findTransmissionReason(this.state(), false, this.config.labels);
        return this.toAction(reason, 'transmit');
    });

    /**
     * What the step of the test says beyond being the one to do: that the latest test is of other content than the
     * details and the books hold now, which needs a new one, or that the test of this content was refused. Nothing
     * otherwise, like before the first test, or while one runs, which its reason says.
     */
    protected readonly testStatus: Signal<EBilanzStepStatusView> = computed(() => {
        const id: string = `${this.idPrefix()}-test-status`;
        const latest: EBilanzFilingModel | undefined = EBilanzViewUtilities.findLatestTest(this.state());
        const running: string | undefined = EBilanzViewUtilities.findTransmissionReason(this.state(), true, this.config.labels);
        if (latest == undefined || this.acceptedTest() != undefined || this.filedReason() != undefined || running != undefined) {
            return { text: '', classes: STATUS_CLASSES.neutral, id };
        }
        // a test of other content than the details and the books hold now, which sending it as a test prepares again
        if (!this.preparedAsEntered() || latest.contentHash !== this.preparation()?.contentHash) {
            return { text: this.labels.testOutdated, classes: STATUS_CLASSES.neutral, id };
        }
        return latest.status === EBilanzTransmissionStatus.REFUSED
            ? { text: this.labels.testRefusedOn(this.formatMoment(latest.createdAt)), classes: STATUS_CLASSES.error, id }
            : { text: '', classes: STATUS_CLASSES.neutral, id };
    });

    /**
     * The ids that describe the button that sends it as a test: its status and why it is disabled.
     */
    protected readonly testDescription: Signal<string | undefined> = computed(() => {
        const ids: string[] = [
            ...this.testStatus().text ? [this.testStatus().id] : [],
            ...this.testAction().reason == undefined ? [] : [this.testAction().reasonId]
        ];
        return ids.length ? ids.join(' ') : undefined;
    });

    /**
     * Whether the downloads are disabled, and why. A filed E-Bilanz still downloads. Without an exporter, a single
     * disabled button says why.
     */
    protected readonly exportAction: Signal<EBilanzActionView> = computed(() => {
        const reason: string | undefined = this.state().exporters.length ? this.readinessReason() : this.labels.noExporters;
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
        return this.toAction(this.readinessReason() ?? this.filedReason() ?? running, 'manual-filing');
    });

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Prepares the E-Bilanz unless it is prepared as the details hold it, and starts sending it as a test, which the
     * api sends in the background. The E-Bilanz shows its result once it has one.
     */
    protected async transmitTest(): Promise<void> {
        await this.send(async () => {
            await this.prepareIfNeeded();
            await this.eBilanzService.transmitTest(this.state().fiscalYearId);
            this.outcome.emit({ kind: 'announcement', message: this.labels.sendingStarted, messages: [], recorded: true });
        });
    }

    /**
     * Prepares the E-Bilanz unless it is prepared as the details hold it, then downloads it with an exporter, and saves
     * it.
     * @param exporter - The exporter.
     */
    protected async downloadExport(exporter: EBilanzExporterModel): Promise<void> {
        await this.send(async () => {
            await this.prepareIfNeeded();
            try {
                BookkeepingFileUtilities.save(await this.eBilanzService.resolveExport(this.state().fiscalYearId, exporter));
            }
            catch (error) {
                // the download itself is no step of filing, so its error goes where every other error goes.
                this.errorHandler.handleError(error);
            }
        });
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
        if (!await this.dialogService.confirm(ConfirmDialogComponent, question)) {
            return;
        }
        await this.send(async () => {
            // the api asks for the second factor of the user, which the interceptor of the auth of the app asks for
            await this.eBilanzService.transmit(this.state().fiscalYearId);
            this.outcome.emit({ kind: 'announcement', message: this.labels.sendingStarted, messages: [], recorded: true });
        });
    }

    /**
     * Prepares the E-Bilanz unless it is prepared as the details hold it, then asks for the protocol of a filing by
     * hand, and records it once the user confirms with one.
     */
    protected async recordManualFiling(): Promise<void> {
        let ready: boolean = false;
        await this.send(async () => {
            await this.prepareIfNeeded();
            ready = true;
        });
        if (!ready) {
            return;
        }
        const recordFiling: EntityActionWithForm<string> = EBilanzViewUtilities.resolveManualFilingAction(
            this.labels,
            this.eBilanzService,
            () => this.outcome.emit({ kind: 'announcement', message: this.labels.manuallyFiled, messages: [], recorded: true })
        );
        await this.actionService.run(recordFiling, this.state().fiscalYearId);
    }

    private async prepareIfNeeded(): Promise<void> {
        const preparationInput: EBilanzPreparationInputModel | undefined = this.preparationInput();
        // the buttons only send with complete details
        if (preparationInput == undefined || EBilanzViewUtilities.isPreparedAs(this.state(), preparationInput)) {
            return;
        }
        await this.eBilanzService.prepare(this.state().fiscalYearId, preparationInput);
        this.prepared.emit();
    }

    private async send(request: () => Promise<void>): Promise<void> {
        this.sending.set(true);
        try {
            await request();
        }
        catch (error) {
            // a refusal of the api is the answer, like for an E-Bilanz that still needs something, without a
            // certificate, or a second factor the user didn't give. Anything else is a mistake, which goes on to the
            // error handler.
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