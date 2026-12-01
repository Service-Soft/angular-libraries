import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
    afterNextRender,
    booleanAttribute,
    Component,
    computed,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    Injector,
    input,
    InputSignalWithTransform,
    linkedSignal,
    resource,
    ResourceRef,
    Signal,
    signal,
    untracked,
    viewChild,
    WritableSignal
} from '@angular/core';
import {
    BookkeepingDayUtilities,
    BookkeepingFiscalYearUtilities,
    BookkeepingViewDirective,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzLabels,
    EBilanzService
} from '@service-soft/ngx-bookkeeping/api';
import { BadgeColor, BadgeComponent } from '@service-soft/ui/badge';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { STEPPER_CONFIG, StepComponent, StepperBeforeNext, StepperComponent, StepperConfig } from '@service-soft/ui/stepper';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import {
    BookkeepingAccountModel,
    EBilanzCertificateSettingsModel,
    EBilanzContentModel,
    EBilanzFilingKind,
    EBilanzFilingModel,
    EBilanzFindingModel,
    EBilanzPreviewModel,
    EBilanzStateModel,
    EBilanzTransmissionModel,
    EBilanzTransmissionStatus,
    FiscalYearModel
} from 'zibri-contract';

import { EBilanzAccountMappingsComponent } from './e-bilanz-account-mappings.component';
import { EBilanzCertificateComponent } from './e-bilanz-certificate.component';
import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzContentComponent } from './e-bilanz-content.component';
import { EBilanzFilingComponent } from './e-bilanz-filing.component';
import { EBilanzFilingsComponent } from './e-bilanz-filings.component';
import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzFindingsComponent } from './e-bilanz-findings.component';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzPhase } from './e-bilanz-phase.type';
import { EBilanzPreparationComponent } from './e-bilanz-preparation.component';
import { EBilanzTab } from './e-bilanz-tab.type';
import { EBilanzTestComponent } from './e-bilanz-test.component';
import { EBilanzTransmissionComponent } from './e-bilanz-transmission.component';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

// the parts of the E-Bilanz of a fiscal year are headed one level below it, and a heading of level 6 has no level
// below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

// the step filing opens at, by how far it is filed: preparing, reviewing what was prepared, or sending it once a test of
// it was accepted. Filed, every step is done, which the stepper shows by a step after the last.
const STEP_OF_PHASE: Record<EBilanzPhase, number> = { unprepared: 0, outdated: 0, prepared: 1, tested: 3, filed: 4 };

// the steps after the review need what was reviewed to be prepared, as the books state it now.
const PREPARED_PHASES: Set<EBilanzPhase> = new Set(['prepared', 'tested', 'filed']);

const TABS: EBilanzTab[] = ['filing', 'records', 'accountMappings', 'certificate'];

// how long the E-Bilanz waits before it loads again while a transmission runs: every few seconds at first, then less
// often, as a transmission can take many minutes. Loading it again only reads, it never sends.
const POLL_DELAY_IN_MS: number = 2000;
const POLL_BACKOFF: number = 1.5;
const MAX_POLL_DELAY_IN_MS: number = 20_000;

let nextId: number = 0;

/**
 * What the status badge of the E-Bilanz says.
 */
type EBilanzStatusView = {
    /**
     * The status.
     */
    label: string,
    /**
     * The color of the badge.
     */
    color: BadgeColor
};

/**
 * The config of the steppers of the E-Bilanz: the one of the app, whose "Step 5 of 4" of a filed E-Bilanz, whose
 * every step is done, says "Step 4 of 4".
 * @returns The config of the parent injector, with the progress at most at the last step.
 */
function resolveStepperConfig(): StepperConfig {
    const parent: StepperConfig = inject(STEPPER_CONFIG, { skipSelf: true });
    return { ...parent, progressLabel: (current, total) => parent.progressLabel(Math.min(current, total), total) };
}

/**
 * The E-Bilanz of the books of provideBookkeepingConfig, by the routes at the baseUrl of provideEBilanzConfig:
 * `<ngx-e-bilanz canPrepare canTransmit canManage />`. It shows the E-Bilanz of a closed fiscal year, the latest at
 * first, with its status and its deadline, and the tabs of filing it, its records, and with `canManage` the account
 * mappings and the ELSTER certificate.
 *
 * Filing it takes four steps: preparing it with the balance sheet the user chooses, of which there is no default, and
 * the figures the findings ask for; reviewing what it needs and its content; sending it as a test; and sending it for
 * real, or downloading it and marking it as filed by hand. A step opens once the one before is done, and the test is
 * left out by whoever files it by hand. It opens at the step of how far it is filed.
 *
 * Nothing is ever sent by itself, also not by going to a step or a tab. With `canPrepare` it downloads with each
 * exporter of the api, and with `canTransmit` it is sent as a test, sent for real once a test of the same content was
 * accepted and the user confirmed what is sent, and marked as filed by hand with its protocol. A button that can't be
 * used is disabled with why and how to enable it, like while the app can't send it. The defaults of the three come
 * from the config.
 *
 * The api sends in the background, which can take minutes: while a transmission runs, the E-Bilanz says so and loads
 * again every few seconds, then less often, until it has its result, also when it was opened while one ran, and stops
 * once it is destroyed. A transmission whose result is not known may have reached the tax administration: a warning
 * asks the user to check that in ELSTER, and then to mark it as filed by hand or to confirm that ELSTER didn't receive
 * it. Nothing of its kind is sent until then. Once filed, it is corrected by preparing it again, which says what the
 * correction corrects.
 */
@Component({
    selector: 'ngx-e-bilanz',
    templateUrl: './e-bilanz.component.html',
    imports: [
        BadgeComponent,
        CalloutComponent,
        DataListComponent,
        EBilanzAccountMappingsComponent,
        EBilanzCertificateComponent,
        EBilanzContentComponent,
        EBilanzFilingComponent,
        EBilanzFilingsComponent,
        EBilanzFindingsComponent,
        EBilanzPreparationComponent,
        EBilanzTestComponent,
        EBilanzTransmissionComponent,
        EmptyStateComponent,
        HeadingComponent,
        InputSelectComponent,
        LoadingDirective,
        StepComponent,
        StepperComponent,
        TabComponent,
        TabsComponent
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

    private readonly message: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('message');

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
    readonly canTransmit: InputSignalWithTransform<boolean, unknown> = input(this.eBilanzConfig.canTransmit, { transform: booleanAttribute });

    /**
     * Whether the user may map accounts and upload the certificate, like with `bookkeeping.e-bilanz.manage`, which
     * shows their tabs.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.eBilanzConfig.canManage, { transform: booleanAttribute });

    /**
     * The texts of the E-Bilanz.
     */
    protected readonly labels: EBilanzLabels = this.eBilanzConfig.labels;

    /**
     * The level of the heading of the E-Bilanz of a fiscal year.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of its parts, like a step or a tab, one below.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    /**
     * The level of the headings inside a step, one below the step.
     */
    protected readonly stepContentLevel: HeadingLevel = SECTION_LEVELS[SECTION_LEVELS[this.config.headingLevel]];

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
    protected readonly accountList: Signal<BookkeepingAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * The numbers of the accounts a finding about an account links to: none while the user may not map them, as the
     * tab of the account mappings doesn't show then.
     */
    protected readonly accountNumbers: Signal<Set<string>> = computed(() => {
        return this.canManage() ? new Set(this.accountList().map(account => account.number)) : new Set();
    });

    // the E-Bilanz states a closed fiscal year only, the latest first
    private readonly closedFiscalYears: Signal<FiscalYearModel[]> = computed(() => {
        return [...this.getFiscalYears()].reverse().filter(fiscalYear => fiscalYear.closedAt != undefined);
    });

    /**
     * The closed fiscal years to choose from, the latest first.
     */
    protected readonly closedFiscalYearOptions: Signal<InputOption<string>[]> = computed(() => {
        return BookkeepingFiscalYearUtilities.resolveOptions(this.closedFiscalYears(), this.config.dateFormat, this.locale);
    });

    /**
     * Whether the books have fiscal years, but none of them is closed.
     */
    protected readonly hasNoClosedFiscalYears: Signal<boolean> = computed(() => {
        return this.fiscalYears.hasValue() && !this.hasNoFiscalYears() && !this.closedFiscalYears().length;
    });

    /**
     * The id of the fiscal year whose E-Bilanz shows: the latest closed one at first. It stays while it is one of them.
     */
    protected readonly eBilanzFiscalYearId: WritableSignal<string | undefined> = linkedSignal<FiscalYearModel[], string | undefined>({
        source: this.closedFiscalYears,
        computation: (fiscalYears, previous) => {
            if (previous?.value != undefined && fiscalYears.some(fiscalYear => fiscalYear.id === previous.value)) {
                return previous.value;
            }
            return fiscalYears[0]?.id;
        }
    });

    /**
     * The fiscal year whose E-Bilanz shows.
     */
    protected readonly eBilanzFiscalYear: Signal<FiscalYearModel | undefined> = computed(() => {
        return this.closedFiscalYears().find(fiscalYear => fiscalYear.id === this.eBilanzFiscalYearId());
    });

    // counts what changed the E-Bilanz, after each of which the preview is dropped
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

    // only loaded for a user who uploads the certificate, the only one its tab and what sending needs show to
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
     * Whether to say that sending needs the certificate as well: to a user who uploads it, while none is uploaded.
     */
    protected readonly certificateMissing: Signal<boolean> = computed(() => {
        const settings: EBilanzCertificateSettingsModel | undefined = this.certificateSettingsValue();
        return this.canManage() && settings != undefined && settings.certificateUploadedAt == undefined;
    });

    /**
     * How far the E-Bilanz is filed, undefined while it loads.
     */
    protected readonly phase: Signal<EBilanzPhase | undefined> = computed(() => {
        const state: EBilanzStateModel | undefined = this.stateValue();
        return state == undefined ? undefined : EBilanzViewUtilities.resolvePhase(state);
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
     * Why the step after the review didn't open, or an empty string. It starts over at every step.
     */
    protected readonly stepReason: WritableSignal<string> = linkedSignal({ source: this.step, computation: () => '' });

    /**
     * The tab that shows.
     */
    protected readonly tab: WritableSignal<EBilanzTab> = signal('filing');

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
     * What the steps last announced, or an empty string, in a live region that always exists.
     */
    protected readonly announcement: Signal<string> = computed(() => {
        const outcome: EBilanzOutcome | undefined = this.outcome();
        return outcome?.kind === 'announcement' ? outcome.message : '';
    });

    /**
     * Whether the user may neither download nor send the E-Bilanz, which the last step says.
     */
    protected readonly mayNotFile: Signal<boolean> = computed(() => !this.canPrepare() && !this.canTransmit());

    /**
     * The last preview, which shows in place of the latest preparation. It starts over with another fiscal year, and
     * once something changed the E-Bilanz.
     */
    protected readonly preview: WritableSignal<EBilanzPreviewModel | undefined> = linkedSignal<string, EBilanzPreviewModel | undefined>({
        source: computed(() => `${this.eBilanzFiscalYearId() ?? ''} ${this.revision()}`),
        computation: () => undefined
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
    protected readonly findings: Signal<EBilanzFindingModel[]> = computed(() => this.preview()?.findings ?? this.stateValue()?.findings ?? []);

    /**
     * What the content that shows is: a preview, or the latest preparation and when it was prepared.
     */
    protected readonly contentNote: Signal<string> = computed(() => {
        if (this.preview() != undefined) {
            return this.labels.review.previewNote;
        }
        const state: EBilanzStateModel | undefined = this.stateValue();
        const preparation: EBilanzFilingModel | undefined = state == undefined ? undefined : EBilanzViewUtilities.findPreparation(state);
        return preparation == undefined ? this.labels.review.noContent : this.labels.review.preparationNote(this.formatMoment(preparation.createdAt));
    });

    /**
     * How the E-Bilanz was filed, or undefined while it isn't.
     */
    protected readonly filedSummary: Signal<string | undefined> = computed(() => {
        const state: EBilanzStateModel | undefined = this.stateValue();
        const filing: EBilanzFilingModel | undefined = state == undefined ? undefined : EBilanzViewUtilities.findFiling(state);
        if (filing == undefined) {
            return undefined;
        }
        const moment: string = this.formatMoment(filing.createdAt);
        return filing.kind === EBilanzFilingKind.TRANSMISSION
            ? this.labels.common.transmittedSummary(moment, filing.ticket ?? '')
            : this.labels.common.manuallyFiledSummary(moment);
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
     * The status of the E-Bilanz: filed, filed while it is being corrected, prepared, prepared before the books changed,
     * or not prepared.
     */
    protected readonly status: Signal<EBilanzStatusView | undefined> = computed(() => {
        const phase: EBilanzPhase | undefined = this.phase();
        if (phase !== 'filed' && this.stateValue()?.filed === true) {
            return { label: this.labels.common.correcting, color: 'secondary' };
        }
        switch (phase) {
            case undefined: {
                return undefined;
            }
            case 'filed': {
                return { label: this.labels.common.filed, color: 'success' };
            }
            case 'unprepared': {
                return { label: this.labels.common.notPrepared, color: 'neutral' };
            }
            case 'outdated': {
                return { label: this.labels.common.outdated, color: 'error' };
            }
            case 'prepared':
            case 'tested': {
                return { label: this.labels.common.prepared, color: 'primary' };
            }
        }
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
        return this.fiscalYears.isLoading() || this.settings.isLoading() || this.accounts.isLoading() || this.state.status() === 'loading';
    });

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
        this.destroyRef.onDestroy(() => {
            this.destroyed = true;
            this.stopPolling();
        });
    }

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

    /**
     * Opens the step after the preparation and the review only once the E-Bilanz is prepared as the books state it,
     * and says why otherwise. The test opens the last step without being sent, for whoever files it by hand.
     * @param index - The index of the current step.
     * @returns Whether the stepper goes on.
     */
    protected readonly beforeNext: StepperBeforeNext = index => {
        const phase: EBilanzPhase | undefined = this.phase();
        if (index > 1 || (phase != undefined && PREPARED_PHASES.has(phase))) {
            return true;
        }
        this.stepReason.set(phase === 'outdated' ? this.labels.common.outdatedReason : this.labels.common.notPreparedReason);
        return false;
    };

    /**
     * Shows a tab, which ui-tabs names by its value.
     * @param tab - The value of the tab.
     */
    protected selectTab(tab: string | undefined): void {
        const found: EBilanzTab | undefined = TABS.find(candidate => candidate === tab);
        if (found != undefined) {
            this.tab.set(found);
        }
    }

    /**
     * Opens the step or the tab the element of a finding is in, and moves the focus to the element once it shows.
     * @param target - The element.
     */
    protected goToTarget(target: EBilanzFindingTarget): void {
        switch (target.place) {
            case 'figures': {
                this.tab.set('filing');
                this.step.set(0);
                break;
            }
            case 'account': {
                this.tab.set('accountMappings');
                break;
            }
            case 'balanceSheet':
            case 'incomeStatement':
            case 'fixedAssets': {
                this.tab.set('filing');
                this.step.set(1);
                this.contentTab.set(target.place);
                break;
            }
        }
        // hidden, a tab or a step is inert, so the element takes the focus once it shows
        afterNextRender(() => this.document.getElementById(target.id)?.focus(), { injector: this.injector });
    }

    /**
     * Shows the records, from the button of the last step, and moves the focus to their heading.
     */
    protected showRecords(): void {
        this.tab.set('records');
        afterNextRender(() => this.records()?.focusHeading(), { injector: this.injector });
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
        afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
    }

    /**
     * Says that the E-Bilanz was prepared, which opens the review once it loaded again.
     */
    protected takePreparation(): void {
        this.takeOutcome({ kind: 'announcement', message: this.labels.preparation.preparedAnnouncement, messages: [], recorded: true });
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
     * Loads the E-Bilanz again after something changed it, like a preparation, a transmission or a mapping, and drops
     * the preview, which may state it otherwise now.
     */
    protected reload(): void {
        this.revision.update(revision => revision + 1);
        this.state.reload();
    }

    private schedulePoll(fiscalYearId: string): void {
        const delay: number = Math.min(POLL_DELAY_IN_MS * POLL_BACKOFF ** this.pollCount, MAX_POLL_DELAY_IN_MS);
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
        if (!this.destroyed && this.pollTimer == undefined && this.runningTransmissionId() != undefined && fiscalYearId === this.eBilanzFiscalYearId()) {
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
