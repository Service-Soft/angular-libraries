import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender,
    booleanAttribute,
    Component,
    computed,
    DestroyRef,
    effect,
    inject,
    Injector,
    input,
    InputSignal,
    InputSignalWithTransform,
    linkedSignal,
    output,
    OutputEmitterRef,
    resource,
    ResourceRef,
    Signal,
    signal,
    untracked,
    viewChild,
    WritableSignal } from '@angular/core';
import { BookkeepingDayUtilities,
    BookkeepingFiscalYearUtilities,
    BookkeepingViewDirective,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { HeadingComponent, HeadingLevel, HeadingUtilities } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { STEPPER_CONFIG, StepperConfig } from '@service-soft/ui/stepper';
import { BookkeepingAccountModel,
    EBilanzAccountingStandard,
    EBilanzAccountingStandardProposalModel,
    EBilanzCertificateSettingsModel,
    EBilanzContentModel,
    EBilanzFilingModel,
    EBilanzFindingModel,
    EBilanzPreparationInputModel,
    EBilanzPreviewModel,
    EBilanzStateModel,
    EBilanzTransmissionModel,
    EBilanzTransmissionStatus,
    FiscalYearModel } from 'zibri-contract';

import { EBilanzAccountMappingsComponent } from './e-bilanz-account-mappings.component';
import { EBilanzCertificateComponent } from './e-bilanz-certificate.component';
import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzFiledElsewhereComponent } from './e-bilanz-filed-elsewhere.component';
import { EBilanzFilingsComponent } from './e-bilanz-filings.component';
import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzPhase } from './e-bilanz-phase.type';
import { EBilanzStatusComponent } from './e-bilanz-status.component';
import { EBilanzStepsComponent } from './e-bilanz-steps.component';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

// the steps of filing: the details, the review of their preview, and filing it.
const DETAILS_STEP: number = 0;
const REVIEW_STEP: number = 1;
const FILE_STEP: number = 2;

// the step filing opens at, by how far it is filed: the details, the review once the books changed since it was
// prepared, or filing it once it is prepared. Filed, every step is done, which the stepper shows by a step after the
// last.
const STEP_OF_PHASE: Record<EBilanzPhase, number> = {
    unprepared: DETAILS_STEP,
    outdated: REVIEW_STEP,
    prepared: FILE_STEP,
    tested: FILE_STEP,
    filed: 3
};

// how long the preview waits for the details to stop changing, like while a figure is typed, before it is loaded.
const PREVIEW_DELAY_IN_MS: number = 400;

// how long the E-Bilanz waits before it loads again while a transmission runs: every few seconds at first, then less
// often, as a transmission can take many minutes. Loading it again only reads, it never sends.
const POLL_DELAY_IN_MS: number = 2000;
const POLL_BACKOFF: number = 1.5;
const MAX_POLL_DELAY_IN_MS: number = 20_000;

let nextId: number = 0;

/**
 * How far the E-Bilanz of a fiscal year was filed when the view last showed it.
 */
type SeenPhase = {
    /**
     * The id of the fiscal year.
     */
    fiscalYearId: string,
    /**
     * How far its E-Bilanz was filed.
     */
    phase: EBilanzPhase
};

/**
 * What the preview of the details is loaded for.
 */
type PreviewParams = {
    /**
     * The id of the fiscal year.
     */
    fiscalYearId: string,
    /**
     * What the details hold.
     */
    preparationInput: EBilanzPreparationInputModel,
    /**
     * How often something changed the E-Bilanz, after each of which the preview loads again.
     */
    revision: number
};

/**
 * The preview loaded last, and the fiscal year it is of.
 */
type LoadedPreview = {
    /**
     * The id of the fiscal year.
     */
    fiscalYearId: string,
    /**
     * The preview, undefined while it loads.
     */
    preview: EBilanzPreviewModel | undefined
};

/**
 * The config of the steppers of the E-Bilanz: the one of the app, whose "Step 4 of 3" of a filed E-Bilanz, whose
 * every step is done, says "Step 3 of 3".
 * @returns The config of the parent injector, with the progress at most at the last step.
 */
function resolveStepperConfig(): StepperConfig {
    const parent: StepperConfig = inject(STEPPER_CONFIG, { skipSelf: true });
    return { ...parent, progressLabel: (current, total) => parent.progressLabel(Math.min(current, total), total) };
}

/**
 * The E-Bilanz of a closed fiscal year of the books of provideBookkeepingConfig, by the routes at the baseUrl of
 * provideEBilanzConfig: `<ngx-e-bilanz [closedFiscalYearId]="id" canPrepare canTransmit canManage />`. The annual
 * statement shows it in a dialog, from the obligation to file it. It shows the E-Bilanz with its status and its
 * deadline, the steps of filing it, and its records below them. With `canManage` the account mappings show below the
 * details, and the ELSTER certificate where it is sent from. `filed` emits once it becomes filed while it shows.
 *
 * Filing it takes three steps: the details, which are the balance sheet, proposed by the api as the one filed for an
 * earlier fiscal year or else the Einheitsbilanz, and the figures of the statement of changes in fixed assets the books
 * don't hold; the review of what it needs and its content, previewed by itself whenever the details or the books
 * change; and filing it, by sending it as a test and then for real, or by downloading it and marking it as filed by
 * hand. Next goes on once the details are complete and the preview needs nothing more. It opens at the step of how far
 * it is filed, and the details stay editable until it is filed.
 *
 * Nothing is ever sent by itself, also not by going to a step. Sending it as a test, downloading it and marking it as
 * filed by hand prepare it first, unless the latest preparation is what the details hold: the preparation is archived,
 * and is what is sent. With `canPrepare` it downloads with each exporter of the api, and with `canTransmit` it is sent
 * as a test, sent for real once a test of the same content was accepted and the user confirmed what is sent, and marked
 * as filed by hand with its protocol. A button that can't be used is disabled with why and how to enable it, like
 * while the app can't send it. The defaults of the three come from the config.
 *
 * The api sends in the background, which can take minutes: while a transmission runs, the E-Bilanz says so and loads
 * again every few seconds, then less often, until it has its result, also when it was opened while one ran, and stops
 * once it is destroyed. A transmission whose result is not known may have reached the tax administration: a warning
 * asks the user to check that in ELSTER, and then to mark it as filed by hand or to confirm that ELSTER didn't receive
 * it. Nothing of its kind is sent until then. Once filed, it is corrected by filing it again, with the details saying
 * what the correction corrects.
 */
@Component({
    selector: 'ngx-e-bilanz',
    templateUrl: './e-bilanz.component.html',
    imports: [
        CalloutComponent,
        DataListComponent,
        EBilanzAccountMappingsComponent,
        EBilanzCertificateComponent,
        EBilanzFiledElsewhereComponent,
        EBilanzFilingsComponent,
        EBilanzStatusComponent,
        EBilanzStepsComponent,
        HeadingComponent,
        LoadingDirective
    ],
    providers: [{ provide: STEPPER_CONFIG, useFactory: resolveStepperConfig }],
    host: { class: 'block' }
})
export class EBilanzComponent extends BookkeepingViewDirective {
    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly eBilanzConfig: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly document: Document = inject(DOCUMENT);

    private readonly injector: Injector = inject(Injector);

    private readonly destroyRef: DestroyRef = inject(DestroyRef);

    private readonly steps: Signal<EBilanzStepsComponent | undefined> = viewChild(EBilanzStepsComponent);

    // the next time the E-Bilanz loads again while a transmission runs, and how often it did since that one started
    private pollTimer: ReturnType<typeof setTimeout> | undefined = undefined;

    private pollCount: number = 0;

    private destroyed: boolean = false;

    // the transmissions seen running, whose result the E-Bilanz says once it has one
    private readonly watchedTransmissionIds: Set<string> = new Set();

    private readonly records: Signal<EBilanzFilingsComponent | undefined> = viewChild(EBilanzFilingsComponent);

    /**
     * Whether the user may prepare and download the E-Bilanz, like with `bookkeeping.e-bilanz.prepare`.
     */
    readonly canPrepare: InputSignalWithTransform<boolean, unknown> = input(this.eBilanzConfig.canPrepare, { transform: booleanAttribute });

    /**
     * Whether the user may send the E-Bilanz and mark it as filed by hand, like with `bookkeeping.e-bilanz.transmit`.
     */
    readonly canTransmit: InputSignalWithTransform<boolean, unknown> = input(
        this.eBilanzConfig.canTransmit,
        { transform: booleanAttribute }
    );

    /**
     * Whether the user may map accounts and upload the certificate, like with `bookkeeping.e-bilanz.manage`, which
     * shows their tabs.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.eBilanzConfig.canManage, { transform: booleanAttribute });

    /**
     * The id of the closed fiscal year whose E-Bilanz it shows.
     */
    readonly closedFiscalYearId: InputSignal<string> = input.required<string>();

    /**
     * The level of its heading. The headingLevel of provideBookkeepingConfig by default.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * Whether it shows its heading, the E-Bilanz of the fiscal year, beside its status. Turn it off where that heading
     * is already above it, like in a dialog headed by it; its parts are still headed one level below `headingLevel`.
     */
    readonly showsHeading: InputSignalWithTransform<boolean, unknown> = input(true, { transform: booleanAttribute });

    /**
     * Emits once the E-Bilanz of the fiscal year becomes filed while it shows: sent and accepted, or marked as filed by
     * hand, also as a correction. Not for one that was filed already when it showed.
     */
    readonly filed: OutputEmitterRef<void> = output();

    /**
     * The texts of the E-Bilanz.
     */
    protected readonly labels: EBilanzLabels = this.eBilanzConfig.labels;

    /**
     * The level of the headings of its parts, like a step or the records, one below.
     */
    protected readonly sectionLevel: Signal<HeadingLevel> = computed(() => HeadingUtilities.resolveSubLevel(this.headingLevel()));

    /**
     * What the ids of its elements start with, unique on the page.
     */
    protected readonly idPrefix: string = `ngx-e-bilanz-${nextId++}`;

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * The accounts of the books, which the findings and the mappings name.
     */
    protected readonly accountList: Signal<BookkeepingAccountModel[]> = computed(() => {
        return this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
    });

    /**
     * The numbers of the accounts a finding about an account links to: none while the user may not map them, as the
     * account mappings don't show then.
     */
    protected readonly accountNumbers: Signal<Set<string>> = computed(() => {
        return this.canManage() ? new Set(this.accountList().map(account => account.number)) : new Set();
    });

    /**
     * The id of the fiscal year whose E-Bilanz shows.
     */
    protected readonly eBilanzFiscalYearId: Signal<string> = computed(() => this.closedFiscalYearId());

    /**
     * The fiscal year whose E-Bilanz shows, undefined until the fiscal years are loaded.
     */
    protected readonly eBilanzFiscalYear: Signal<FiscalYearModel | undefined> = computed(() => {
        return this.getFiscalYears().find(fiscalYear => fiscalYear.id === this.eBilanzFiscalYearId());
    });

    // counts what changed the E-Bilanz, after each of which the preview loads again
    private readonly revision: WritableSignal<number> = signal(0);

    // loaded again with reload, which keeps what shows while it loads, so the steps keep what they said
    private readonly state: ResourceRef<EBilanzStateModel | undefined> = resource({
        params: () => this.eBilanzFiscalYearId(),
        loader: async ({ params }) => await this.eBilanzService.resolveState(params)
    });

    /**
     * The E-Bilanz of the fiscal year, kept while it loads again, undefined while it loads for another fiscal year.
     */
    protected readonly stateValue: Signal<EBilanzStateModel | undefined> = computed(() => {
        const state: EBilanzStateModel | undefined = this.state.hasValue() ? this.state.value() : undefined;
        return state?.fiscalYearId === this.eBilanzFiscalYearId() ? state : undefined;
    });

    // the id of the transmission being sent right now, which the E-Bilanz loads again for until it has a result
    private readonly runningTransmissionId: Signal<string | undefined> = computed(() => {
        const state: EBilanzStateModel | undefined = this.stateValue();
        return state == undefined ? undefined : EBilanzViewUtilities.findRunningTransmission(state)?.id;
    });

    // only loaded for a user who uploads the certificate, the only one it and what sending needs show to
    private readonly certificateSettings: ResourceRef<EBilanzCertificateSettingsModel | undefined> = resource({
        params: () => this.canManage() ? true : undefined,
        loader: async () => await this.eBilanzService.resolveCertificateSettings()
    });

    /**
     * Whether a certificate is uploaded, undefined while that loads.
     */
    protected readonly certificateSettingsValue: Signal<EBilanzCertificateSettingsModel | undefined> = computed(() => {
        return this.certificateSettings.hasValue() ? this.certificateSettings.value() : undefined;
    });

    /**
     * Whether it couldn't be loaded whether a certificate is uploaded.
     */
    protected readonly certificateFailed: Signal<boolean> = computed(() => this.certificateSettings.error() != undefined);

    /**
     * How far the E-Bilanz is filed, undefined while it loads.
     */
    protected readonly phase: Signal<EBilanzPhase | undefined> = computed(() => {
        const state: EBilanzStateModel | undefined = this.stateValue();
        return state == undefined ? undefined : EBilanzViewUtilities.resolvePhase(state);
    });

    /**
     * Whether no version of the taxonomy covers the fiscal year, while its E-Bilanz isn't filed: it is then only marked as
     * filed elsewhere, and its steps don't show.
     */
    protected readonly withoutTaxonomy: Signal<boolean> = computed(() => {
        return this.stateValue()?.taxonomyVersion === null && this.phase() !== 'filed';
    });

    /**
     * The index of the step of filing that shows: the one of how far the E-Bilanz is filed, again once that changes.
     * Going to a step sends nothing.
     */
    protected readonly step: WritableSignal<number> = linkedSignal<EBilanzPhase | undefined, number>({
        source: this.phase,
        computation: phase => phase == undefined ? 0 : STEP_OF_PHASE[phase]
    });

    /**
     * The tab of the content that shows.
     */
    protected readonly contentTab: WritableSignal<EBilanzContentTab> = signal('balanceSheet');

    /**
     * What a step last said about a request the user sent, undefined for nothing. It starts over with another fiscal
     * year.
     */
    protected readonly outcome: WritableSignal<EBilanzOutcome | undefined> = linkedSignal<string | undefined, EBilanzOutcome | undefined>({
        source: this.eBilanzFiscalYearId,
        computation: () => undefined
    });

    /**
     * What a preview and a preparation send, as the details hold it, undefined while they are incomplete.
     */
    protected readonly preparationInput: WritableSignal<EBilanzPreparationInputModel | undefined> = signal(undefined);

    // compared by value: the details emit a new input for the same details, which would load the preview again
    private readonly previewParams: Signal<PreviewParams | undefined> = computed(
        () => {
            const preparationInput: EBilanzPreparationInputModel | undefined = this.preparationInput();
            return preparationInput == undefined || this.withoutTaxonomy()
                ? undefined
                : { fiscalYearId: this.eBilanzFiscalYearId(), preparationInput, revision: this.revision() };
        },
        { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) }
    );

    // previews the details whenever they or the books change, once they stopped changing for a moment. A preview only
    // reads, it keeps nothing.
    private readonly previewResource: ResourceRef<EBilanzPreviewModel | undefined> = resource({
        params: () => this.previewParams(),
        loader: async ({ params, abortSignal }) => {
            await new Promise<void>((resolve, reject) => {
                const timer: ReturnType<typeof setTimeout> = setTimeout(resolve, PREVIEW_DELAY_IN_MS);
                abortSignal.addEventListener('abort', () => {
                    clearTimeout(timer);
                    reject(abortSignal.reason);
                }, { once: true });
            });
            return await this.eBilanzService.resolvePreview(params.fiscalYearId, params.preparationInput);
        }
    });

    /**
     * The last preview of the fiscal year, which shows in place of the latest preparation, kept while the next one
     * loads.
     */
    protected readonly preview: Signal<EBilanzPreviewModel | undefined> = linkedSignal<LoadedPreview, EBilanzPreviewModel | undefined>({
        source: () => ({
            fiscalYearId: this.eBilanzFiscalYearId(),
            preview: this.previewResource.hasValue() ? this.previewResource.value() : undefined
        }),
        computation: (source, previous) => source.preview
            ?? (previous?.source.fiscalYearId === source.fiscalYearId ? previous.value : undefined)
    });

    /**
     * Whether the preview of the details is loading, whose findings aren't known until then.
     */
    protected readonly previewPending: Signal<boolean> = computed(() => this.previewResource.isLoading());

    /**
     * Why the preview of the details failed, like what the api refused it with, or undefined while it didn't.
     */
    protected readonly previewError: Signal<string | undefined> = computed(() => {
        const error: unknown = this.previewResource.error();
        if (error == undefined) {
            return undefined;
        }
        return (error instanceof HttpErrorResponse ? ErrorResponseUtilities.findMessage(error) : undefined)
            ?? this.commonLabels.requestFailed;
    });

    /**
     * Where the balance sheet the api proposes comes from: the fiscal year it was filed for, or that the books state no
     * tax adjustments. Undefined while the api proposes none or the commercial balance sheet, whose hint says why, or
     * the fiscal year isn't loaded.
     */
    protected readonly accountingStandardProposalNote: Signal<string | undefined> = computed(() => {
        const proposal: EBilanzAccountingStandardProposalModel | undefined = this.stateValue()?.accountingStandardProposal;
        if (proposal == undefined || proposal.accountingStandard === EBilanzAccountingStandard.COMMERCIAL) {
            return undefined;
        }
        if (proposal.fiscalYearId == undefined) {
            return this.labels.preparation.accountingStandardProposedDefault;
        }
        const fiscalYear: FiscalYearModel | undefined = this.getFiscalYears().find(candidate => candidate.id === proposal.fiscalYearId);
        return fiscalYear == undefined
            ? undefined
            : this.labels.preparation.accountingStandardProposedFrom(this.resolveFiscalYearLabel(fiscalYear));
    });

    /**
     * The format of the amounts of the account mappings, which show below the details for a user who manages them, as
     * what the E-Bilanz states depends on them. Undefined while they don't show.
     */
    protected readonly mappingsFormat: Signal<Intl.NumberFormat | undefined> = computed(() => {
        return this.canManage() && this.step() === DETAILS_STEP ? this.format() : undefined;
    });

    /**
     * The content that shows: of the preview, or of the latest preparation.
     */
    protected readonly content: Signal<EBilanzContentModel | undefined> = computed(() => {
        return this.preview()?.content ?? this.stateValue()?.content ?? undefined;
    });

    /**
     * What the E-Bilanz needs: as the preview states it, or as the books state it with what the latest preparation took.
     */
    protected readonly findings: Signal<EBilanzFindingModel[]> = computed(() => {
        return this.preview()?.findings ?? this.stateValue()?.findings ?? [];
    });

    /**
     * What the content that shows is: a preview, or the latest preparation and when it was prepared.
     */
    protected readonly contentNote: Signal<string> = computed(() => {
        if (this.preview() != undefined) {
            return this.labels.review.previewNote;
        }
        const state: EBilanzStateModel | undefined = this.stateValue();
        const preparation: EBilanzFilingModel | undefined = state == undefined ? undefined : EBilanzViewUtilities.findPreparation(state);
        return preparation == undefined
            ? this.labels.review.noContent
            : this.labels.review.preparationNote(this.formatMoment(preparation.createdAt));
    });

    /**
     * The heading of the E-Bilanz of the fiscal year.
     */
    protected readonly title: Signal<string> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.eBilanzFiscalYear();
        return fiscalYear == undefined ? '' : this.labels.common.eBilanz(this.resolveFiscalYearLabel(fiscalYear));
    });

    /**
     * What the fiscal year is called.
     */
    protected readonly fiscalYearLabel: Signal<string> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.eBilanzFiscalYear();
        return fiscalYear == undefined ? '' : this.resolveFiscalYearLabel(fiscalYear);
    });

    /**
     * The first and the last day of the fiscal year.
     */
    protected readonly period: Signal<string> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.eBilanzFiscalYear();
        return fiscalYear == undefined ? '' : `${this.formatDay(fiscalYear.start)} – ${this.formatDay(fiscalYear.end)}`;
    });

    /**
     * The deadline of the E-Bilanz.
     */
    protected readonly summary: Signal<DataListItem[]> = computed(() => {
        const state: EBilanzStateModel | undefined = this.stateValue();
        return state == undefined ? [] : [{ label: this.labels.common.deadline, value: this.formatDay(new Date(state.deadline)) }];
    });

    /**
     * Whether the books or the E-Bilanz are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        // not while the E-Bilanz loads again, which keeps what shows: the indicator makes its content inert, which would
        // take the focus from the message a request moved it to
        return this.fiscalYears.isLoading()
            || this.settings.isLoading()
            || this.accounts.isLoading()
            || this.state.status() === 'loading';
    });

    /**
     * Whether the books couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.fiscalYears, this.settings, this.accounts].some(loaded => loaded.error() != undefined);
    });

    /**
     * Whether the E-Bilanz of the fiscal year couldn't be loaded.
     */
    protected readonly stateFailed: Signal<boolean> = computed(() => this.state.error() != undefined);

    constructor() {
        super();
        // the E-Bilanz loads again while a transmission runs, also one that ran when it opened, until it has a result
        effect(() => {
            const fiscalYearId: string | undefined = this.eBilanzFiscalYearId();
            const running: string | undefined = this.runningTransmissionId();
            untracked(() => {
                this.stopPolling();
                if (running != undefined && fiscalYearId != undefined) {
                    this.pollCount = 0;
                    this.schedulePoll(fiscalYearId);
                }
            });
        });
        // says the result of each transmission it saw running, once the E-Bilanz has it
        effect(() => {
            const state: EBilanzStateModel | undefined = this.stateValue();
            if (state != undefined) {
                untracked(() => this.takeTransmissions(state.transmissions));
            }
        });
        // says once the E-Bilanz becomes filed, which it only does after a phase of the same fiscal year that wasn't
        // filed, so one filed already when it showed says nothing
        let seen: SeenPhase | undefined = undefined;
        effect(() => {
            const fiscalYearId: string = this.eBilanzFiscalYearId();
            const phase: EBilanzPhase | undefined = this.phase();
            if (phase == undefined) {
                return;
            }
            untracked(() => {
                if (phase === 'filed' && seen?.fiscalYearId === fiscalYearId && seen.phase !== 'filed') {
                    this.filed.emit();
                }
                seen = { fiscalYearId, phase };
            });
        });
        this.destroyRef.onDestroy(() => {
            this.destroyed = true;
            this.stopPolling();
        });
    }

    /**
     * Opens the step the element of a finding is in, and moves the focus to the element once it shows.
     * @param target - The element.
     */
    protected goToTarget(target: EBilanzFindingTarget): void {
        switch (target.place) {
            case 'figures': {
                this.step.set(DETAILS_STEP);
                break;
            }
            case 'account': {
                this.step.set(DETAILS_STEP);
                break;
            }
            case 'balanceSheet':
            case 'incomeStatement':
            case 'fixedAssets': {
                this.step.set(REVIEW_STEP);
                this.contentTab.set(target.place);
                break;
            }
        }
        // hidden, a step is inert, so the element takes the focus once it shows
        afterNextRender(() => this.document.getElementById(target.id)?.focus(), { injector: this.injector });
    }

    /**
     * Moves the focus to the heading of the records below the steps, from the button of the last step.
     */
    protected showRecords(): void {
        this.records()?.focusHeading();
    }

    /**
     * Says what a step was answered with, above the steps, where the focus moves: the step can change once the
     * E-Bilanz loaded again, like to the next one after an accepted test. A record loads the E-Bilanz again.
     * @param outcome - What the step was answered with.
     */
    protected takeOutcome(outcome: EBilanzOutcome): void {
        this.outcome.set(outcome);
        if (outcome.recorded) {
            this.reload();
        }
        afterNextRender(() => this.steps()?.focusMessage(), { injector: this.injector });
    }

    /**
     * Takes whether a certificate is uploaded after an upload, and loads the E-Bilanz again, which can be sent then.
     * @param settings - Whether a certificate is uploaded.
     */
    protected takeCertificate(settings: EBilanzCertificateSettingsModel): void {
        this.certificateSettings.set(settings);
        this.reload();
    }

    /**
     * Loads the E-Bilanz again after something changed it, like a preparation, a transmission or a mapping, and the
     * preview with it, which may state it otherwise now.
     */
    protected reload(): void {
        this.revision.update(revision => revision + 1);
        this.state.reload();
    }

    private schedulePoll(fiscalYearId: string): void {
        const delay: number = Math.min(POLL_DELAY_IN_MS * (POLL_BACKOFF ** this.pollCount), MAX_POLL_DELAY_IN_MS);
        this.pollTimer = setTimeout(() => void this.poll(fiscalYearId), delay);
    }

    private stopPolling(): void {
        clearTimeout(this.pollTimer);
        this.pollTimer = undefined;
    }

    // set, not reloaded: a reload shows the loading indicator every few seconds, and drops the preview.
    private async poll(fiscalYearId: string): Promise<void> {
        this.pollTimer = undefined;
        this.pollCount++;
        try {
            const state: EBilanzStateModel = await this.eBilanzService.resolveState(fiscalYearId);
            if (this.destroyed || fiscalYearId !== this.eBilanzFiscalYearId()) {
                return;
            }
            this.state.set(state);
        }
        catch (error) {
            // a request that failed is tried again the next time, as it only reads. Anything else is a mistake.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
        }
        // the effect only starts polling for another transmission, so the same one is polled on from here
        if (
            !this.destroyed
            && this.pollTimer == undefined
            && this.runningTransmissionId() != undefined
            && fiscalYearId === this.eBilanzFiscalYearId()
        ) {
            this.schedulePoll(fiscalYearId);
        }
    }

    private takeTransmissions(transmissions: EBilanzTransmissionModel[]): void {
        for (const transmission of transmissions) {
            if (transmission.status === EBilanzTransmissionStatus.TRANSMITTING) {
                this.watchedTransmissionIds.add(transmission.id);
            }
            else if (this.watchedTransmissionIds.delete(transmission.id)) {
                // a result that is not known says nothing here: its warning shows until it is settled
                this.outcome.set(EBilanzViewUtilities.resolveTransmissionOutcome(transmission, this.labels));
            }
        }
    }

    private resolveFiscalYearLabel(fiscalYear: FiscalYearModel): string {
        return BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }

    private formatMoment(moment: string): string {
        return BookkeepingDayUtilities.formatMoment(new Date(moment), this.config.dateFormat, this.locale);
    }
}