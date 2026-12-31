import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute,
    Component,
    computed,
    contentChild,
    inject,
    Injector,
    input,
    InputSignal,
    InputSignalWithTransform,
    linkedSignal,
    resource,
    ResourceRef,
    Signal,
    Type,
    viewChild,
    WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ANNUAL_STATEMENT_OBLIGATION_ACTIONS,
    AnnualStatementObligationAction,
    AnnualStatementObligationDialogData,
    AnnualStatementPhase,
    BookkeepingAnnualStatementLabels,
    BookkeepingFiscalYearUtilities,
    BookkeepingLink,
    BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { FiscalYearClosingComponent, FiscalYearDetailsComponent, FiscalYearExportComponent, FiscalYearPostingRulesComponent } from '@service-soft/ngx-bookkeeping/fiscal-years';
import { StatementComponent } from '@service-soft/ngx-bookkeeping/statement';
import { DialogOptions, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel, HeadingUtilities } from '@service-soft/ui/heading';
import { LinkComponent } from '@service-soft/ui/link';
import { LoadingDirective } from '@service-soft/ui/loading';
import { STEPPER_CONFIG, StepComponent, StepperBeforeNext, StepperComponent, StepperConfig } from '@service-soft/ui/stepper';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import { BookkeepingAccountModel,
    BookkeepingConformanceFormModel,
    BookkeepingFiscalYearRequirementsModel,
    BookkeepingObligationKindModel,
    BookkeepingObligationModel,
    BookkeepingStatementType,
    FiscalYearClosingResultModel,
    FiscalYearModel,
    FiscalYearReopeningResultModel } from 'zibri-contract';

import { AnnualStatementChecksDirective } from './annual-statement-checks.directive';
import { AnnualStatementObligationView } from './annual-statement-obligation-view.model';
import { AnnualStatementObligationsComponent } from './annual-statement-obligations.component';

// the steps every annual statement has: the details, the statements and the closing. The obligations follow when
// there are any.
const FIXED_STEPS: number = 3;

// the step that closes the fiscal year, the last of those every annual statement has.
const CLOSING_STEP: number = 2;

// the step of the obligations, after the closing, where there are any.
const OBLIGATIONS_STEP: number = 3;

/**
 * What how far the annual statement is, and the step it opens at, depend on: the fiscal year, and how far it is as
 * loaded.
 */
type PhaseSource = {
    // eslint-disable-next-line jsdoc/require-jsdoc
    fiscalYearId: string,
    // eslint-disable-next-line jsdoc/require-jsdoc
    phase: AnnualStatementPhase | undefined
};

/**
 * What the obligations of a fiscal year are loaded by: its id, and when it was closed, undefined while it is open, so
 * they load again once it is closed, and again after a reopening.
 */
type ObligationsParams = {
    // eslint-disable-next-line jsdoc/require-jsdoc
    fiscalYearId: string,
    // eslint-disable-next-line jsdoc/require-jsdoc
    closedAt: number | undefined
};

/**
 * What the obligations that show are kept by: the fiscal year, and its obligations as loaded, undefined while they load.
 */
type ObligationListSource = {
    // eslint-disable-next-line jsdoc/require-jsdoc
    fiscalYearId: string | undefined,
    // eslint-disable-next-line jsdoc/require-jsdoc
    obligations: BookkeepingObligationModel[] | undefined
};

/**
 * What an obligation and an obligation kind or action are matched by.
 */
type ObligationName = {
    // eslint-disable-next-line jsdoc/require-jsdoc
    conformance: string,
    // eslint-disable-next-line jsdoc/require-jsdoc
    name: string
};

/**
 * The config of the stepper of the annual statement: the one of the app, whose "Step 5 of 4" of a fiscal year whose
 * every step is done says "Step 4 of 4", as the stepper shows that by a step after the last.
 * @returns The config of the parent injector, with the progress at most at the last step.
 */
function resolveStepperConfig(): StepperConfig {
    const parent: StepperConfig = inject(STEPPER_CONFIG, { skipSelf: true });
    return { ...parent, progressLabel: (current, total) => parent.progressLabel(Math.min(current, total), total) };
}

/**
 * The annual statement of one fiscal year of the books of provideBookkeepingConfig, the page an app routes to from
 * `ngx-annual-statements`:
 * `<ngx-annual-statement [fiscalYearId]="id" [backLink]="['/annual-statements']" canReopen />`.
 * Its heading names the fiscal year, and with `backLink`, a link above it leads back to the table of every fiscal year.
 *
 * Its steps are the details, what the statements need beside the books and the checks of the app below them; the
 * balance sheet and the income statement; the closing with the entries proposed before it and the export for a tax
 * audit; and, once the year is closed, what the api asks of it, like filing its E-Bilanz or adopting its annual
 * accounts, each with its deadline. A closed year the api asks nothing of has no such step. It opens at the first step
 * not done, also with another `fiscalYearId`, and the user goes back to a step done before.
 *
 * An obligation the api records as done by hand is marked here, where the api grants the user `fulfill` on it. One with
 * an action of provideAnnualStatementObligationActions has a button that opens its dialog instead, after which the
 * obligations load again, like `resolveEBilanzObligationAction` of `@service-soft/ngx-bookkeeping/e-bilanz-action`,
 * which opens the E-Bilanz in a dialog that closes once it is filed. What the user may do in it comes from the
 * `grantedActions` of the obligation, so the annual statement knows no permission of it. One with actions of its
 * conformance on the api the app registered no action for says that it can't be done here. One with the form of a notice
 * of the tax office, `assessment`, like a tax return, records a notice in a dialog, where the api grants `assess`.
 *
 * Put what the app checks before closing into it, like whether every transaction of the bank is matched:
 * `<ng-template ngxAnnualStatementChecks let-fiscalYear>…</ng-template>`. The first step shows it with the fiscal
 * year.
 *
 * The first step shows the details and the posting rules of the fiscal year, which `ngx-fiscal-years` changes. With
 * `canReopen`, a closed year is reopened with a reason in a dialog, which asks the FiscalYearFilingResolver provided
 * whether its accounts are filed, like `provideFiscalYearFilingResolver(EBilanzService)`. The button of an action
 * shows to every user, as its dialog shows what the user may do.
 */
@Component({
    selector: 'ngx-annual-statement',
    templateUrl: './annual-statement.component.html',
    imports: [
        AnnualStatementObligationsComponent,
        FiscalYearClosingComponent,
        FiscalYearDetailsComponent,
        FiscalYearExportComponent,
        FiscalYearPostingRulesComponent,
        HeadingComponent,
        LinkComponent,
        LoadingDirective,
        NgTemplateOutlet,
        RouterLink,
        StatementComponent,
        StepComponent,
        StepperComponent,
        TabComponent,
        TabsComponent
    ],
    providers: [{ provide: STEPPER_CONFIG, useFactory: resolveStepperConfig }],
    host: { class: 'block' }
})
export class AnnualStatementComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    /**
     * The id of the fiscal year whose annual statement shows, like the one of the route.
     */
    readonly fiscalYearId: InputSignal<string> = input.required<string>();

    /**
     * Where the link above the heading leads back to, like the route of the table of the annual statements, as
     * routerLink takes it. Without it, there is no such link.
     */
    readonly backLink: InputSignal<BookkeepingLink | undefined> = input<BookkeepingLink>();

    /**
     * Whether the user may reopen a closed fiscal year, like with `bookkeeping.reopen-fiscal-year`.
     */
    readonly canReopen: InputSignalWithTransform<boolean, unknown> = input(this.config.canReopen, { transform: booleanAttribute });

    /**
     * What the app checks before closing, which the first step shows.
     */
    protected readonly checks: Signal<AnnualStatementChecksDirective | undefined> = contentChild(AnnualStatementChecksDirective);

    /**
     * The texts of the annual statement.
     */
    protected readonly labels: BookkeepingAnnualStatementLabels = this.config.labels.annualStatement;

    /**
     * The level of the heading of the annual statement.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of its steps, one below.
     */
    protected readonly stepLevel: HeadingLevel = HeadingUtilities.resolveSubLevel(this.config.headingLevel);

    /**
     * The level of the headings inside of a step, one below them.
     */
    protected readonly contentLevel: HeadingLevel = HeadingUtilities.resolveSubLevel(this.stepLevel);

    /**
     * The balance sheet, which a tab of the statements shows.
     */
    protected readonly balanceSheet: BookkeepingStatementType = BookkeepingStatementType.BALANCE_SHEET;

    /**
     * The income statement, which a tab of the statements shows.
     */
    protected readonly incomeStatement: BookkeepingStatementType = BookkeepingStatementType.INCOME_STATEMENT;

    // the actions of the obligations the app registers.
    private readonly actions: AnnualStatementObligationAction[] = inject(ANNUAL_STATEMENT_OBLIGATION_ACTIONS);

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * The accounts of the books, which the closing books on.
     */
    protected readonly accountList: Signal<BookkeepingAccountModel[]> = computed(() => {
        return this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
    });

    /**
     * The fiscal year whose annual statement shows, undefined while the fiscal years load or when the books have none of
     * the id.
     */
    protected readonly shownFiscalYear: Signal<FiscalYearModel | undefined> = computed(() => {
        return this.getFiscalYears().find(fiscalYear => fiscalYear.id === this.fiscalYearId());
    });

    /**
     * Whether the fiscal years loaded without one of the id.
     */
    protected readonly isMissing: Signal<boolean> = computed(() => this.fiscalYears.hasValue() && this.shownFiscalYear() == undefined);

    /**
     * The heading of the annual statement.
     */
    protected readonly title: Signal<string> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.shownFiscalYear();
        return fiscalYear == undefined ? '' : this.labels.title(this.resolveLabel(fiscalYear));
    });

    // what the fiscal year needs, only for the forms of its conformances, which name what it holds for them, like the
    // average number of employees of a corporation and the legal reserve of a UG.
    private readonly requirementsOfYear: ResourceRef<BookkeepingFiscalYearRequirementsModel | undefined> = resource({
        params: () => this.fiscalYearId(),
        loader: async ({ params }) => await this.bookkeepingService.resolveFiscalYearRequirements(params)
    });

    /**
     * The forms of what the conformances ask of the fiscal year that shows. None while they load, and where the api
     * doesn't answer them, like with its requirements route off: its values then show by their keys.
     */
    protected readonly conformanceForms: Signal<BookkeepingConformanceFormModel[]> = computed(() => {
        return this.requirementsOfYear.hasValue() ? this.requirementsOfYear.value()?.conformanceForms ?? [] : [];
    });

    // the obligations of the api with actions of their conformance, of which one without an action of the app says so.
    // None where the api doesn't answer them, like before zibri 3.5
    private readonly obligationKinds: ResourceRef<BookkeepingObligationKindModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.findObligationKinds()
    });

    private readonly obligations: ResourceRef<BookkeepingObligationModel[] | undefined> = resource({
        params: (): ObligationsParams | undefined => {
            const fiscalYear: FiscalYearModel | undefined = this.shownFiscalYear();
            return fiscalYear == undefined ? undefined : { fiscalYearId: fiscalYear.id, closedAt: fiscalYear.closedAt?.getTime() };
        },
        // an open fiscal year shows those it will have once closed, so the step of the obligations shows before
        loader: async ({ params }) => await this.bookkeepingService.resolveObligations(params.fiscalYearId, params.closedAt == undefined)
    });

    // the obligations of the fiscal year that shows, undefined while they load. They stay while those of the same
    // fiscal year load again, like after the dialog of an action closed, or once it is closed, so the step of the
    // obligations doesn't go away meanwhile.
    private readonly obligationList: Signal<BookkeepingObligationModel[] | undefined> = linkedSignal<
        ObligationListSource,
        BookkeepingObligationModel[] | undefined
    >({
        source: () => ({
            fiscalYearId: this.fiscalYearId(),
            obligations: this.obligations.hasValue() ? this.obligations.value() : undefined
        }),
        computation: (source, previous) => source.obligations
            ?? (previous != undefined && previous.source.fiscalYearId === source.fiscalYearId ? previous.value : undefined)
    });

    /**
     * What the fiscal year asks for, or will ask for once closed, each with its action, none while that loads.
     */
    protected readonly obligationViews: Signal<AnnualStatementObligationView[]> = computed(() => {
        const kinds: BookkeepingObligationKindModel[] = this.obligationKinds.hasValue() ? this.obligationKinds.value() : [];
        return (this.obligationList() ?? []).map(obligation => {
            const isOf: (candidate: ObligationName) => boolean = candidate => {
                return candidate.conformance === obligation.conformance && candidate.name === obligation.name;
            };
            const action: AnnualStatementObligationAction | undefined = this.actions.find(isOf);
            // one with a document is marked as done once the document was downloaded, which only an action offers
            const needsAction: boolean = kinds.some(isOf) || (obligation.documentForms?.length ?? 0) > 0;
            return { key: this.getObligationKey(obligation), obligation, action, actionMissing: action == undefined && needsAction };
        });
    });

    /**
     * Whether the obligations of the closed fiscal year couldn't be loaded. Those an open one will have are only shown
     * where the api tells them, like not an api before zibri 3.5.
     */
    protected readonly obligationsFailed: Signal<boolean> = computed(() => {
        return this.obligations.error() != undefined && this.shownFiscalYear()?.closedAt != undefined;
    });

    /**
     * Whether the fiscal year that shows is open, whose obligations are those it will have once closed.
     */
    protected readonly isOpenYear: Signal<boolean> = computed(() => this.shownFiscalYear()?.closedAt == undefined);

    /**
     * Whether the step of the obligations shows: for a fiscal year the api asks something of, also before it is
     * closed, or a closed one that couldn't be asked what.
     */
    protected readonly showsObligations: Signal<boolean> = computed(() => this.obligationViews().length > 0 || this.obligationsFailed());

    // how many steps show, after the last of which a fiscal year is done
    private readonly stepCount: Signal<number> = computed(() => FIXED_STEPS + (this.showsObligations() ? 1 : 0));

    // how far the annual statement is, undefined while that isn't known yet.
    private readonly loadedPhase: Signal<AnnualStatementPhase | undefined> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.shownFiscalYear();
        if (fiscalYear == undefined) {
            return undefined;
        }
        const obligations: BookkeepingObligationModel[] | undefined = this.obligationList();
        // a closed fiscal year whose obligations still load isn't known yet, one whose obligations failed is closed
        const isLoading: boolean = fiscalYear.closedAt != undefined && obligations == undefined && !this.obligationsFailed();
        return isLoading ? undefined : BookkeepingFiscalYearUtilities.resolvePhase(fiscalYear, obligations);
    });

    // how far the annual statement is, which stays while the obligations of the same fiscal year load again, like once
    // it is closed. Undefined while that isn't known yet for the fiscal year.
    private readonly phase: Signal<AnnualStatementPhase | undefined> = linkedSignal<PhaseSource, AnnualStatementPhase | undefined>({
        source: () => ({ fiscalYearId: this.fiscalYearId(), phase: this.loadedPhase() }),
        computation: (source, previous) => {
            const isSameFiscalYear: boolean = previous?.source.fiscalYearId === source.fiscalYearId;
            return source.phase ?? (isSameFiscalYear ? previous?.value : undefined);
        }
    });

    /**
     * The index of the step that shows: the first one not done once that is known, again with another fiscal year.
     */
    protected readonly step: WritableSignal<number> = linkedSignal<PhaseSource, number>({
        source: () => ({ fiscalYearId: this.fiscalYearId(), phase: this.phase() }),
        computation: (source, previous) => {
            const isSameFiscalYear: boolean = previous?.source.fiscalYearId === source.fiscalYearId;
            // what the user does in a step, like closing the year, stays in that step, where its message shows
            if (isSameFiscalYear && previous?.source.phase != undefined) {
                return previous.value;
            }
            if (source.phase != undefined) {
                return this.resolveStep(source.phase);
            }
            return isSameFiscalYear ? previous?.value ?? 0 : 0;
        }
    });

    /**
     * Whether the user left the last step, after which the view says how far the fiscal year is.
     */
    protected readonly isFinished: Signal<boolean> = computed(() => this.step() >= this.stepCount());

    /**
     * Whether every obligation of the closed fiscal year is done, so the annual statement is too.
     */
    protected readonly isDone: Signal<boolean> = computed(() => this.phase() === 'done');

    /**
     * How far the fiscal year is, once the user left the last step, else an empty string.
     */
    protected readonly finishedNote: Signal<string> = computed(() => {
        if (!this.isFinished()) {
            return '';
        }
        return this.isDone() ? this.labels.complete : this.labels.obligationsOpen;
    });

    /**
     * What the button of the last step says: that it finishes the annual statement once nothing is left to do, else
     * only that it closes the steps.
     */
    protected readonly finishLabel: Signal<string> = computed(() => {
        return this.isDone() ? this.labels.finish : this.labels.finishWithOpenObligations;
    });

    /**
     * Whether the fiscal year is open and has ended, so its closing step closes it.
     */
    private readonly isClosable: Signal<boolean> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.shownFiscalYear();
        return fiscalYear?.closedAt == undefined && fiscalYear != undefined && BookkeepingFiscalYearUtilities.hasEnded(fiscalYear);
    });

    /**
     * What the button of the closing step says while the fiscal year is open and has ended: that it closes it.
     * Undefined for the next or finish of the stepper before its end and once it is closed.
     */
    protected readonly closingSubmitLabel: Signal<string | undefined> = computed(() => {
        return this.isClosable() ? this.config.labels.fiscalYears.close : undefined;
    });

    private readonly closing: Signal<FiscalYearClosingComponent | undefined> = viewChild(FiscalYearClosingComponent);

    /**
     * Whether the books are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.fiscalYears.isLoading() || this.settings.isLoading() || this.accounts.isLoading();
    });

    /**
     * Whether the books couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.fiscalYears, this.settings, this.accounts].some(loaded => loaded.error() != undefined);
    });

    /**
     * Closes an open fiscal year by the button of the closing step, once the user confirmed it, and goes on to its
     * obligations, which show before already, or finishes without any. It stays at the closing while the user cancels
     * or the api refuses it, whose message shows there. Before its end, the closing step goes on without closing it. The
     * obligations an open fiscal year will have lead back to the closing, as nothing is done before it. Every other step
     * goes on.
     * @param index - The index of the current step.
     * @returns Whether the stepper goes on.
     */
    protected readonly beforeNext: StepperBeforeNext = async index => {
        if (!this.isOpenYear()) {
            return true;
        }
        if (index === OBLIGATIONS_STEP) {
            this.step.set(CLOSING_STEP);
            return false;
        }
        const closing: FiscalYearClosingComponent | undefined = this.closing();
        return index !== CLOSING_STEP || closing == undefined || !this.isClosable() ? true : await closing.close();
    };

    /**
     * Opens the dialog of the action of an obligation, and loads the obligations again once it closed, however it
     * closed, so they show as the api has them now.
     * @param fiscalYear - The closed fiscal year that asks for the obligation.
     * @param view - The obligation with its action.
     */
    protected async openAction(fiscalYear: FiscalYearModel, view: AnnualStatementObligationView): Promise<void> {
        const action: AnnualStatementObligationAction | undefined = view.action;
        if (action == undefined) {
            return;
        }
        const dialog: Type<unknown> = await action.loadDialog();
        const data: AnnualStatementObligationDialogData = { fiscalYear, obligation: view.obligation };
        const options: DialogOptions = {
            ...action.options,
            heading: action.heading?.(data) ?? action.options?.heading,
            injector: this.injector
        };
        await this.dialogService.open(dialog, data, options).closed;
        this.obligations.reload();
    }

    /**
     * Opens the dialog that records a notice of the tax office for an obligation, loaded only once it is opened, after
     * which the obligations load again.
     * @param fiscalYear - The closed fiscal year that asks for the obligation.
     * @param view - The obligation.
     */
    protected async openAssessment(fiscalYear: FiscalYearModel, view: AnnualStatementObligationView): Promise<void> {
        const dialog: Type<unknown> = (await import('./obligation-assessment-dialog.component')).ObligationAssessmentDialogComponent;
        const data: AnnualStatementObligationDialogData = { fiscalYear, obligation: view.obligation };
        // wide enough for the fields of a notice to sit side by side
        const heading: string = this.config.labels.assessment.title;
        await this.dialogService.open(dialog, data, { size: 'lg', heading, closeButton: true, injector: this.injector }).closed;
        this.obligations.reload();
    }

    /**
     * Takes a closed fiscal year, and the next one it opened.
     * @param result - What closing answered.
     */
    protected takeClosing(result: FiscalYearClosingResultModel): void {
        this.fiscalYears.update(fiscalYears => {
            const others: FiscalYearModel[] = (fiscalYears ?? [])
                .filter(fiscalYear => fiscalYear.id !== result.fiscalYear.id && fiscalYear.id !== result.nextFiscalYear.id);
            return [...others, result.fiscalYear, result.nextFiscalYear].sort((a, b) => a.start.getTime() - b.start.getTime());
        });
    }

    /**
     * Takes a reopened fiscal year, and the next one whose opening balances were reversed.
     * @param result - What reopening answered.
     */
    protected takeReopening(result: FiscalYearReopeningResultModel): void {
        const changed: FiscalYearModel[] = result.nextFiscalYear == undefined
            ? [result.fiscalYear]
            : [result.fiscalYear, result.nextFiscalYear];
        this.fiscalYears.update(fiscalYears => (fiscalYears ?? [])
            .map(fiscalYear => changed.find(candidate => candidate.id === fiscalYear.id) ?? fiscalYear));
    }

    /**
     * Takes an obligation as the api answered marking it.
     * @param changed - The obligation.
     */
    protected takeObligation(changed: BookkeepingObligationModel): void {
        // what was filed changes what others ask for, like the return that deducts it
        if (changed.amount !== undefined) {
            this.obligations.reload();
            return;
        }
        const key: string = this.getObligationKey(changed);
        this.obligations.update(obligations => (obligations ?? [])
            .map(obligation => this.getObligationKey(obligation) === key ? changed : obligation));
    }

    /**
     * Shows every step as done, from the button of the last step.
     */
    protected finish(): void {
        this.step.set(this.stepCount());
    }

    // what identifies an obligation, the conformance asking for it and its name.
    private getObligationKey(obligation: BookkeepingObligationModel): string {
        return `${obligation.conformance} ${obligation.name}`;
    }

    // the step it opens at: the details of an open fiscal year; of a closed one the obligations while one isn't done; a
    // step after the last once everything is done.
    private resolveStep(phase: AnnualStatementPhase): number {
        switch (phase) {
            case 'open': {
                return 0;
            }
            case 'closed': {
                return FIXED_STEPS;
            }
            case 'done': {
                return this.stepCount();
            }
        }
    }

    private resolveLabel(fiscalYear: FiscalYearModel): string {
        return BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }
}