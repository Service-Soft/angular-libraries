import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, ErrorHandler, inject, LOCALE_ID, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFiscalYearsLabels,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ENTITY_DEFINITIONS_CONFIG, EntityClass, EntityDefinitionsConfig } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DialogRef } from '@service-soft/ui/dialog';
import { InputOption } from '@service-soft/ui/input';
import { LoadingDirective } from '@service-soft/ui/loading';
import { StepComponent, StepperBeforeNext, StepperComponent } from '@service-soft/ui/stepper';
import { BookkeepingFiscalYearProposalInputModel,
    BookkeepingFiscalYearProposalModel,
    BookkeepingFiscalYearRequirementModel,
    FiscalYearModel,
    NewFiscalYearModel } from 'zibri-contract';

import { ConformanceFormUtilities } from './conformance-form.utilities';
import { FiscalYearConformancesComponent } from './fiscal-year-conformances.component';
import { FiscalYearDetails } from './fiscal-year-details.model';
import { FiscalYearFormService } from './fiscal-year-form.service';
import { FiscalYearFormUtilities } from './fiscal-year-form.utilities';
import { FiscalYearPeriod } from './fiscal-year-period.model';
import { FiscalYearRequirementUtilities } from './fiscal-year-requirement.utilities';
import { PostingRules } from './posting-rules.model';

// the steps whose input changes what applies to the fiscal year: its period, and the conformances the user chooses.
const PERIOD_STEP: number = 0;
const COMPANY_STEP: number = 1;

/**
 * Adds a fiscal year with everything it needs, in steps: its period, then the rules of the law the books are held to,
 * those its legal form brings shown and those the year chooses, like a small business of § 19 UStG, offered, with what
 * the api requires of the company, then its posting rules. After each step, `POST /fiscal-years/proposal` answers again
 * for what the user entered, so the posting rules are proposed for it, prefilled from the latest fiscal year and the
 * chart of accounts of the api, and only those that apply show, like no output tax of a small business. The first
 * fiscal year of the books starts on the day the user gives, and says what the company was before it where the api
 * needs it; every later one starts the day after the last. What the api requires is required here: a field it needs on
 * its own natively, one of several before the request is sent. What the api says to know before, like that the E-Bilanz
 * of the year can't be prepared in the app, shows above. A refusal of the api shows its message in the dialog, which
 * closes with the fiscal year once it is added. Only used by the fiscal years.
 */
@Component({
    selector: 'ngx-fiscal-year-creation-dialog',
    templateUrl: './fiscal-year-creation-dialog.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        EntityFormComponent,
        FiscalYearConformancesComponent,
        LoadingDirective,
        StepComponent,
        StepperComponent
    ],
    // the properties of the forms read what the api answered in their injection context
    providers: [FiscalYearFormService]
})
export class FiscalYearCreationDialogComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly definitionsConfig: EntityDefinitionsConfig = inject(ENTITY_DEFINITIONS_CONFIG);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly formService: FiscalYearFormService = inject(FiscalYearFormService);

    /**
     * The dialog, to close it with the fiscal year added.
     */
    protected readonly dialogRef: DialogRef<FiscalYearModel> = inject<DialogRef<FiscalYearModel>>(DialogRef);

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The fiscal year the api proposes to add next, from the books alone.
     */
    protected readonly initialProposal: ResourceRef<BookkeepingFiscalYearProposalModel | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveFiscalYearProposal()
    });

    /**
     * The proposal for what the user entered so far: the first one at first, and the one of each step after.
     */
    protected readonly proposal: WritableSignal<BookkeepingFiscalYearProposalModel | undefined> = linkedSignal(() => {
        return this.initialProposal.hasValue() ? this.initialProposal.value() : undefined;
    });

    /**
     * Why the first proposal couldn't be loaded, the message of the api where it has one, or undefined while it didn't
     * fail.
     */
    protected readonly proposalError: Signal<string | undefined> = computed(() => {
        const error: unknown = this.initialProposal.error();
        return error == undefined ? undefined : this.resolveErrorMessage(error, this.commonLabels.loadingFailed);
    });

    /**
     * The index of the current step.
     */
    protected readonly step: WritableSignal<number> = signal(PERIOD_STEP);

    /**
     * What the dialog says about the first day of a fiscal year after the last.
     */
    protected readonly nextStart: Signal<string | undefined> = computed(() => {
        const start: string | null | undefined = this.proposal()?.start;
        return start == undefined
            ? undefined
            : this.labels.nextStart(BookkeepingDayUtilities.format(new Date(start), this.config.dateFormat, this.locale));
    });

    /**
     * The class of the form of the period, which asks for the first day only of the first fiscal year of the books.
     */
    protected readonly periodClass: EntityClass<FiscalYearPeriod> = FiscalYearPeriod;

    /**
     * The period of the fiscal year, as the api proposes it for what the user entered: the first day of the first fiscal
     * year of the books, else the day after the last, and its last day, undefined for the default of the api.
     */
    protected readonly period: WritableSignal<Partial<FiscalYearPeriod>> = linkedSignal(() => ({
        start: this.toLocalDate(this.proposal()?.start),
        end: this.toLocalDate(this.proposal()?.end)
    }));

    // the values naming a journal entry of the year itself, which a new year has none of: the form leaves them out, see resolveDetailsClass.
    private readonly entryPaths: Signal<string[]> = computed(() => ConformanceFormUtilities.resolveEntryPaths(this.formService.forms()));

    /**
     * The class of the form of the details, with the values the conformances applying ask for.
     */
    protected readonly detailsClass: Signal<EntityClass<FiscalYearDetails>> = computed(() => {
        return FiscalYearFormUtilities.resolveDetailsClass(
            this.formService.forms(),
            this.formService.requirements(),
            this.definitionsConfig
        );
    });

    /**
     * What the fiscal year holds for its statements: the values the conformances ask for, by their name, what the api
     * proposes, like the average number of employees of the latest fiscal year, and what the user entered, which a later
     * proposal keeps, and the note below the balance sheet, as the first proposal has it and the user changes it after.
     */
    protected readonly details: WritableSignal<Partial<FiscalYearDetails>> = linkedSignal<
        BookkeepingFiscalYearProposalModel | undefined,
        Partial<FiscalYearDetails>
    >({
        source: this.proposal,
        computation: (proposal, previous) => ({
            // a conformance the user chose in a step gets what the api proposes for it, one entered before keeps its values
            conformanceValues: { ...proposal?.conformanceValues, ...previous?.value.conformanceValues },
            balanceSheetNote: previous?.source == undefined ? proposal?.balanceSheetNote ?? undefined : previous.value.balanceSheetNote
        })
    });

    /**
     * The names of the conformances that apply beside those of the legal form, those of the latest fiscal year at first.
     */
    protected readonly additionalConformances: WritableSignal<string[]> = linkedSignal(() => {
        return this.proposal()?.additionalConformances ?? [];
    });

    /**
     * The class of the form of the posting rules, with the accounts the conformances applying ask for.
     */
    protected readonly postingRulesClass: Signal<EntityClass<PostingRules>> = computed(() => {
        return FiscalYearFormUtilities.resolvePostingRulesClass(
            this.formService.forms(),
            this.formService.requirements(),
            this.definitionsConfig
        );
    });

    /**
     * The posting rules, as the api proposes them for what the user entered, and as the user changes them after.
     */
    protected readonly postingRules: WritableSignal<Partial<PostingRules>> = linkedSignal(() => {
        return FiscalYearFormUtilities.resolvePostingRulesValues(this.proposal()?.postingRules);
    });

    /**
     * What the conformances are called that apply to the fiscal year by its legal form, which it doesn't choose.
     */
    protected readonly derivedConformanceLabels: Signal<string[]> = computed(() => {
        return (this.proposal()?.derivedConformances ?? []).map(name => this.config.conformances[name] ?? name);
    });

    /**
     * The conformances the user can choose: those the api offers, and those the year has beside them, to take back.
     */
    protected readonly conformanceOptions: Signal<InputOption<string>[]> = computed(() => {
        const proposal: BookkeepingFiscalYearProposalModel | undefined = this.proposal();
        const names: Set<string> = new Set([...proposal?.additionalConformanceOptions ?? [], ...proposal?.additionalConformances ?? []]);
        return [...names].map(name => ({ label: this.config.conformances[name] ?? name, value: name }));
    });

    /**
     * Whether the bank accounts couldn't be loaded.
     */
    protected readonly bankAccountsFailed: Signal<boolean> = computed(() => this.formService.bankAccounts.error() != undefined);

    /**
     * What the fiscal year still needs before it is added, one line per value, or undefined while it needs nothing.
     */
    protected readonly unmet: WritableSignal<string | undefined> = signal(undefined);

    // what the proposal was last asked for, that of the first one until then, so that going on again without a change
    // keeps the posting rules as the user changed them.
    private lastInput: string | undefined;

    constructor() {
        // the properties of the forms read what the api answered for what the user entered from the FiscalYearFormService
        effect(() => {
            this.formService.answer.set(this.proposal());
            this.formService.isFirst.set(this.proposal()?.isFirst === true);
        });
    }

    /**
     * Goes on once the api answered for the input of the step: what applies after the period and the conformances, and
     * the fiscal year added after the last step.
     * @param index - The index of the current step.
     * @returns Whether the stepper goes on.
     */
    protected readonly beforeNext: StepperBeforeNext = async index => {
        return index === PERIOD_STEP || index === COMPANY_STEP ? await this.refresh() : await this.add();
    };

    /**
     * Asks the api again what applies to what the user entered, where it changed since.
     * @returns Whether the api answered.
     */
    private async refresh(): Promise<boolean> {
        const input: BookkeepingFiscalYearProposalInputModel = this.resolveInput();
        const key: string = JSON.stringify(input);
        if (key === (this.lastInput ?? JSON.stringify(this.resolveInitialInput()))) {
            return true;
        }
        try {
            this.proposal.set(await this.bookkeepingService.resolveFiscalYearProposal(input));
            this.lastInput = key;
            return true;
        }
        catch (error) {
            // handed on rather than thrown: the step stays where it is.
            this.errorHandler.handleError(error);
            return false;
        }
    }

    /**
     * Adds the fiscal year, and closes the dialog with it, unless it still needs a value of one of several fields.
     * @returns Whether it was added.
     */
    private async add(): Promise<boolean> {
        const proposal: BookkeepingFiscalYearProposalModel | undefined = this.proposal();
        if (proposal == undefined) {
            return false;
        }
        const fiscalYear: NewFiscalYearModel = this.resolveFiscalYear(proposal);
        // a value the form leaves out can't be given, so the api answers a requirement of one, if any
        const unmet: BookkeepingFiscalYearRequirementModel[] = FiscalYearRequirementUtilities.findUnmet(
            FiscalYearRequirementUtilities.resolveRequirementsWithout(proposal.requirements, this.entryPaths()),
            { ...fiscalYear, start: fiscalYear.start ?? this.toDay(proposal.start) }
        );
        if (unmet.length) {
            this.unmet.set(unmet.map(requirement => this.labels.requirementUnmet(this.resolveFieldsLabel(requirement))).join('\n'));
            return false;
        }
        this.unmet.set(undefined);
        try {
            this.dialogRef.close(await this.bookkeepingService.createFiscalYear(fiscalYear));
            return true;
        }
        catch (error) {
            // handed on rather than thrown, like a first day that doesn't follow the last fiscal year: the dialog stays open.
            this.errorHandler.handleError(error);
            return false;
        }
    }

    // what the user entered of what the proposal depends on.
    private resolveInput(): BookkeepingFiscalYearProposalInputModel {
        const { start, end }: Partial<FiscalYearPeriod> = this.period();
        return this.toInput(
            this.proposal()?.isFirst === true,
            start == undefined ? undefined : BookkeepingDayUtilities.resolveDay(start),
            end == undefined ? undefined : BookkeepingDayUtilities.resolveDay(end),
            this.additionalConformances()
        );
    }

    // the input the first proposal stands for, which the api answers the same as none.
    private resolveInitialInput(): BookkeepingFiscalYearProposalInputModel {
        const proposal: BookkeepingFiscalYearProposalModel | undefined = this.initialProposal.hasValue()
            ? this.initialProposal.value()
            : undefined;
        return proposal == undefined
            ? {}
            : this.toInput(proposal.isFirst, this.toDay(proposal.start), this.toDay(proposal.end), proposal.additionalConformances ?? []);
    }

    private toInput(
        isFirst: boolean,
        start: Date | undefined,
        end: Date | undefined,
        chosen: string[]
    ): BookkeepingFiscalYearProposalInputModel {
        return {
            ...isFirst && start != undefined ? { start } : {},
            ...end == undefined ? {} : { end },
            // eslint-disable-next-line unicorn/no-null -- the api takes null for none
            additionalConformances: chosen.length ? chosen : null
        };
    }

    /* eslint-disable unicorn/no-null -- the api takes null for a value the fiscal year doesn't have */
    // without the values the form leaves out, which the user didn't see, like an entry of the year before the api proposed
    private resolveFiscalYear(proposal: BookkeepingFiscalYearProposalModel): NewFiscalYearModel {
        const note: string = this.details().balanceSheetNote?.trim() ?? '';
        return FiscalYearRequirementUtilities.resolveFiscalYearWithout({
            ...this.resolveInput(),
            additionalConformances: this.additionalConformances(),
            conformances: proposal.conformances ?? null,
            conformanceValues: this.details().conformanceValues ?? {},
            balanceSheetNote: note || null,
            postingRules: FiscalYearFormUtilities.resolvePostingRules(
                this.postingRules(),
                proposal.postingRules ?? undefined,
                this.formService.unchargedKinds()
            )
        }, this.entryPaths());
    }
    /* eslint-enable unicorn/no-null */

    // the message of a refusal of the api, or the fallback.
    private resolveErrorMessage(error: unknown, fallback: string): string {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        return ErrorResponseUtilities.findMessage(error) ?? fallback;
    }

    // what the values of a requirement are called, joined by "or".
    private resolveFieldsLabel(requirement: BookkeepingFiscalYearRequirementModel): string {
        const labels: Set<string> = new Set(requirement.paths.map(path => this.findPathLabel(path)));
        return [...labels].join(` ${this.labels.or} `);
    }

    // what a value is called: one of the conformances by the text of its form, the others by the labels.
    private findPathLabel(path: string): string {
        const labels: Record<string, string> = {
            start: this.labels.start,
            end: this.labels.end,
            balanceSheetNote: this.labels.balanceSheetNote,
            conformances: this.labels.additionalConformances,
            additionalConformances: this.labels.additionalConformances,
            'postingRules.receivablesAccountId': this.labels.receivablesAccount,
            'postingRules.payablesAccountId': this.labels.payablesAccount,
            'postingRules.revenueAccounts': this.labels.revenueAccounts,
            'postingRules.purchaseAccounts': this.labels.purchaseAccounts,
            'postingRules.outputTaxAccounts': this.labels.outputTaxAccounts,
            'postingRules.inputTaxAccounts': this.labels.inputTaxAccounts,
            'postingRules.outputTaxNotDueAccounts': this.labels.outputTaxNotDueAccounts,
            'postingRules.inputTaxNotDueAccounts': this.labels.inputTaxNotDueAccounts,
            'postingRules.vatSettlementAccountIds': this.labels.vatSettlementAccounts,
            'postingRules.paymentDifferenceAccounts': this.labels.paymentDifferenceAccounts,
            'postingRules.badDebtAccounts': this.labels.badDebtAccounts,
            'postingRules.badDebtRecoveryAccountId': this.labels.badDebtRecoveryAccount,
            'postingRules.exchangeLossAccountId': this.labels.exchangeLossAccount,
            'postingRules.exchangeGainAccountId': this.labels.exchangeGainAccount,
            'postingRules.depreciationAccountId': this.labels.depreciationAccount,
            'postingRules.fixedAssetDisposalAccountId': this.labels.fixedAssetDisposalAccount,
            'postingRules.fixedAssetWriteDownAccountId': this.labels.fixedAssetWriteDownAccount,
            'postingRules.fixedAssetWriteUpAccountId': this.labels.fixedAssetWriteUpAccount,
            'postingRules.fixedAssetAccounts': this.labels.fixedAssetAccounts,
            'postingRules.bankAccounts': this.labels.bankAccounts
        };
        return labels[path] ?? ConformanceFormUtilities.findLabel(this.proposal()?.conformanceForms ?? [], path) ?? path;
    }

    // a day of the api, written like 2026-01-01T00:00:00.000Z, as the date inputs hold it.
    private toLocalDate(day: string | null | undefined): Date | undefined {
        return day == undefined ? undefined : BookkeepingDayUtilities.resolveLocalDate(new Date(day));
    }

    private toDay(day: string | null | undefined): Date | undefined {
        return day == undefined ? undefined : new Date(day);
    }
}