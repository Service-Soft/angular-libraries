import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, linkedSignal, LOCALE_ID, output, OutputEmitterRef, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingFiscalYearsLabels, BookkeepingFiscalYearUtilities, BookkeepingPosting, BookkeepingService, FISCAL_YEAR_FILING_RESOLVER, FiscalYearFilingResolver } from '@service-soft/ngx-bookkeeping/api';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityActionWithForm, formAction } from '@service-soft/ngx-entity/entity';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingAccountModel,
    BookkeepingAccountType,
    BookkeepingClosingProposalModel,
    BookkeepingClosingResultAccountModel,
    FiscalYearClosingResultModel,
    FiscalYearModel,
    FiscalYearReopeningResultModel,
    JournalEntryDetailsModel,
    NewJournalEntryLineModel } from 'zibri-contract';

import { ClosingProposalLineView } from './closing-proposal-line-view.model';
import { ClosingProposalView } from './closing-proposal-view.model';
import { ClosingProposalComponent } from './closing-proposal.component';
import { FiscalYearFiling } from './fiscal-year-filing.type';
import type { FiscalYearReopening } from './fiscal-year-reopening.entity';

// what the view says about the proposals: that they couldn't be loaded, or that there are none.
const NOTE_CLASSES: Record<'failed' | 'none', string> = { failed: 'text-body text-error', none: 'text-body text-on-surface-variant' };

/**
 * What the proposals of a fiscal year are loaded for: the fiscal year, and the last posting of the app, after which
 * they load again, as a posted proposal is proposed no more.
 */
type ProposalsParams = {
    /**
     * The id of the fiscal year.
     */
    fiscalYearId: string,
    /**
     * What the app posted last, undefined before the first.
     */
    lastPosting: BookkeepingPosting | undefined
};

/**
 * Closes a fiscal year: shows the entries its conformances propose before, which the user posts after confirming each,
 * and closes it into the equity account for its result, the one the api proposes at first, with close() once the user
 * confirmed that as well: the form around it, like the step of the annual statement, has the button. A refusal of the
 * api, like while a proposal isn't posted, shows its message. With `canReopen`, a closed fiscal year is reopened in a
 * dialog. Only used by the annual statement.
 */
@Component({
    selector: 'ngx-fiscal-year-closing',
    templateUrl: './fiscal-year-closing.component.html',
    imports: [
        ButtonComponent,
        ClosingProposalComponent,
        InputSelectComponent,
        LoadingDirective
    ],
    // the form of the reopening is a dialog of the closing
    providers: [EntityActionService],
    host: { class: 'grid gap-3' }
})
export class FiscalYearClosingComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly injector: Injector = inject(Injector);

    private readonly actionService: EntityActionService = inject(EntityActionService);

    private readonly filingResolver: FiscalYearFilingResolver | undefined = inject(FISCAL_YEAR_FILING_RESOLVER);

    private readonly message: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('message');

    /**
     * The fiscal year to close.
     */
    readonly fiscalYear: InputSignal<FiscalYearModel> = input.required<FiscalYearModel>();

    /**
     * The accounts of the books, which the proposals book on and the result is carried into.
     */
    readonly accounts: InputSignal<BookkeepingAccountModel[]> = input.required<BookkeepingAccountModel[]>();

    /**
     * How amounts are written, in the currency of the books.
     */
    readonly format: InputSignal<Intl.NumberFormat> = input.required<Intl.NumberFormat>();

    /**
     * Whether the user may reopen the fiscal year once it is closed.
     */
    readonly canReopen: InputSignal<boolean> = input.required<boolean>();

    /**
     * Emits what closing the fiscal year posted, with it and the next.
     */
    readonly closed: OutputEmitterRef<FiscalYearClosingResultModel> = output<FiscalYearClosingResultModel>();

    /**
     * Emits what reopening the fiscal year posted, with it and the next.
     */
    readonly reopened: OutputEmitterRef<FiscalYearReopeningResultModel> = output<FiscalYearReopeningResultModel>();

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    // what starts over with another fiscal year: the year changes when it is saved or closed, its id doesn't.
    private readonly fiscalYearId: Signal<string> = computed(() => this.fiscalYear().id);

    /**
     * Whether the fiscal year is open, and can be closed.
     */
    protected readonly isOpen: Signal<boolean> = computed(() => this.fiscalYear().closedAt == undefined);

    /**
     * Whether the last day of the fiscal year is over, before which it isn't closed.
     */
    protected readonly hasEnded: Signal<boolean> = computed(() => BookkeepingFiscalYearUtilities.hasEnded(this.fiscalYear()));

    /**
     * What the view says about an open fiscal year that hasn't ended yet: the first day it is closed on.
     */
    protected readonly notEndedNote: Signal<string> = computed(() => {
        const firstDay: Date = BookkeepingDayUtilities.resolveNextDay(this.fiscalYear().end);
        return this.labels.notEndedYet(BookkeepingDayUtilities.format(firstDay, this.config.dateFormat, this.locale));
    });

    /**
     * What the view says about a closed fiscal year.
     */
    protected readonly closedNote: Signal<string> = computed(() => {
        const closedAt: Date | null | undefined = this.fiscalYear().closedAt;
        return closedAt == undefined
            ? ''
            : this.labels.closedNote(BookkeepingDayUtilities.format(closedAt, this.config.dateFormat, this.locale));
    });

    private readonly proposals: ResourceRef<BookkeepingClosingProposalModel[] | undefined> = resource({
        // only once the year has ended: what they propose, like the taxes on its result, comes of all of it
        params: (): ProposalsParams | undefined => this.isOpen() && this.hasEnded()
            ? { fiscalYearId: this.fiscalYear().id, lastPosting: this.bookkeepingService.lastPosting() }
            : undefined,
        loader: async ({ params }) => await this.bookkeepingService.resolveClosingProposals(params.fiscalYearId)
    });

    /**
     * Whether the proposals are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.proposals.isLoading());

    /**
     * Whether the proposals couldn't be loaded, like without the permission to close a fiscal year.
     */
    protected readonly proposalsFailed: Signal<boolean> = computed(() => this.proposals.error() != undefined);

    private readonly accountNames: Signal<Map<string, string>> = computed(() => {
        return new Map(this.accounts().map(account => [account.id, BookkeepingAccountUtilities.getLabel(account)]));
    });

    /**
     * The proposals as they show.
     */
    protected readonly proposalViews: Signal<ClosingProposalView[]> = computed(() => {
        const proposals: BookkeepingClosingProposalModel[] = this.proposals.hasValue() ? this.proposals.value() ?? [] : [];
        return proposals.map(proposal => this.toView(proposal));
    });

    /**
     * What the view says about the proposals: that they couldn't be loaded, or that there are none once they are.
     * Undefined while there are some, or they load.
     */
    protected readonly proposalsNote: Signal<string | undefined> = computed(() => {
        if (this.proposalsFailed()) {
            return this.labels.proposalsFailed;
        }
        return this.proposals.hasValue() && !this.proposalViews().length ? this.labels.noProposals : undefined;
    });

    /**
     * The classes of that note.
     */
    protected readonly proposalsNoteClasses: Signal<string> = computed(() => NOTE_CLASSES[this.proposalsFailed() ? 'failed' : 'none']);

    /**
     * The open equity accounts the result can be carried into.
     */
    protected readonly resultAccountOptions: Signal<InputOption<string>[]> = computed(() => this.accounts()
        .filter(account => account.type === BookkeepingAccountType.EQUITY && account.closedAt == undefined)
        .map(account => ({ label: BookkeepingAccountUtilities.getLabel(account), value: account.id })));

    // the account the api proposes for the result: the one of the closing before, else the one of its chart of accounts.
    // None where it can't say, like an api without the route.
    private readonly proposedResultAccount: ResourceRef<BookkeepingClosingResultAccountModel | undefined> = resource({
        params: (): string | undefined => this.isOpen() ? this.fiscalYearId() : undefined,
        loader: async ({ params }) => await this.bookkeepingService.resolveClosingResultAccount(params)
    });

    /**
     * The id of the account the result is carried into, the one the api proposes at first. It starts over with another
     * fiscal year.
     */
    protected readonly resultAccountId: WritableSignal<string | undefined> = linkedSignal(() => {
        return this.proposedResultAccount.hasValue() ? this.proposedResultAccount.value()?.resultAccountId ?? undefined : undefined;
    });

    /**
     * Whether it is loading whether the accounts are filed, before the dialog that reopens the fiscal year opens.
     */
    protected readonly resolvingFiling: WritableSignal<boolean> = signal(false);

    /**
     * What the view last said about a posting or the closing, or an empty string. It starts over with another fiscal
     * year.
     */
    protected readonly announcement: WritableSignal<string> = linkedSignal({ source: this.fiscalYearId, computation: () => '' });

    /**
     * Posts a proposed entry, after the user confirmed it.
     * @param view - The proposal.
     */
    protected async post(view: ClosingProposalView): Promise<void> {
        const posted: JournalEntryDetailsModel | undefined = await this.send(
            this.config.postProposalConfirmDialogData,
            async () => await this.bookkeepingService.postEntry(view.proposal.entry)
        );
        if (posted != undefined) {
            // the proposals load again with the lastPosting of the service, without the one posted.
            this.announcement.set(this.labels.proposalPosted(posted.entry.sequence));
        }
    }

    /**
     * Closes the fiscal year into the result account, after the user confirmed it. Called by the form around it, like
     * the step of the annual statement, which only submits with a result account, as its select is required. A fiscal
     * year that hasn't ended yet isn't closed.
     * @returns Whether it closed, not when the user cancelled.
     */
    async close(): Promise<boolean> {
        const resultAccountId: string | undefined = this.resultAccountId();
        if (resultAccountId == undefined || !this.hasEnded()) {
            return false;
        }
        const result: FiscalYearClosingResultModel | undefined = await this.send(
            this.config.closeConfirmDialogData,
            async () => await this.bookkeepingService.closeFiscalYear(this.fiscalYear().id, { resultAccountId })
        );
        if (result == undefined) {
            return false;
        }
        this.announcement.set(this.labels.closedResult(this.resolveLabel(result.fiscalYear), this.resolveLabel(result.nextFiscalYear)));
        this.closed.emit(result);
        // the form that had the focus is gone with the open fiscal year, and the message says what happened. After the
        // dialog closed, which gives the focus back to what opened it.
        afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
        return true;
    }

    /**
     * Opens the dialog that reopens the fiscal year, which asks why, once it loaded whether its accounts are filed, and
     * says once it did. Filed, it only reopens to correct them.
     */
    protected async reopen(): Promise<void> {
        const fiscalYear: FiscalYearModel = this.fiscalYear();
        this.resolvingFiling.set(true);
        const filing: FiscalYearFiling = await this.resolveFiling(fiscalYear.id);
        this.resolvingFiling.set(false);
        const reopen: EntityActionWithForm<FiscalYearModel> = formAction<FiscalYearModel, FiscalYearReopening>({
            label: this.labels.reopen,
            form: {
                // loaded once the user chose to reopen it
                entity: async () => (await import('./fiscal-year-reopening.entity')).FiscalYearReopening,
                title: this.labels.reopenTitle(this.resolveLabel(fiscalYear)),
                paragraphs: [this.labels.reopenText, this.labels.reopenKeptText],
                callouts: filing === 'filed' ? [{ tone: 'warning', text: this.labels.reopenFiledNote }] : [],
                values: () => ({ filing }),
                color: 'error'
            },
            run: async (closed, reopening) => {
                // the api asks for the second factor of the user, which the interceptor of the auth of the app asks for.
                // Not filed, it is reopened without forCorrection, which the api refuses then.
                const forCorrection: boolean = filing === 'filed'
                    ? reopening.forCorrection === true
                    : filing === 'unknown' && reopening.correctsFiledAccounts === true;
                const result: FiscalYearReopeningResultModel = await this.bookkeepingService.reopenFiscalYear(
                    closed.id,
                    { reason: reopening.reason?.trim() ?? '', forCorrection }
                );
                this.announcement.set(this.labels.reopened(this.resolveLabel(result.fiscalYear)));
                this.reopened.emit(result);
                // the button that had the focus is gone with the closed fiscal year, and the message says what happened.
                afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
            }
        });
        await this.actionService.run(reopen, fiscalYear);
    }

    // unknown without a resolver, and while it couldn't tell, which the user then says in the form.
    private async resolveFiling(fiscalYearId: string): Promise<FiscalYearFiling> {
        if (this.filingResolver == undefined) {
            return 'unknown';
        }
        try {
            return await this.filingResolver.resolveFiled(fiscalYearId) ? 'filed' : 'notFiled';
        }
        catch {
            return 'unknown';
        }
    }

    // sends the request from the dialog that asks for it, which stays open with the error of a refusal, and answers
    // what the api answered, or undefined when the user cancelled.
    private async send<Result>(question: ConfirmDialogData, request: () => Promise<Result>): Promise<Result | undefined> {
        this.announcement.set('');
        let result: Result | undefined;
        const confirmed: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            ...question,
            run: async () => {
                result = await request();
            }
        });
        return confirmed ? result : undefined;
    }

    private toView(proposal: BookkeepingClosingProposalModel): ClosingProposalView {
        const conformance: string = this.config.conformances[proposal.conformance] ?? proposal.conformance;
        return {
            proposal,
            text: proposal.entry.text,
            proposedBy: this.labels.proposedBy(conformance),
            postingDate: BookkeepingDayUtilities.format(proposal.entry.postingDate, this.config.dateFormat, this.locale),
            postLabel: this.labels.postProposalOf(proposal.entry.text),
            linesLabel: this.labels.proposalLines(proposal.entry.text),
            lines: proposal.entry.lines.map(line => this.toLineView(line))
        };
    }

    private toLineView(line: NewJournalEntryLineModel): ClosingProposalLineView {
        return {
            account: this.accountNames().get(line.accountId) ?? line.accountId,
            debit: line.debit == undefined ? '' : BookkeepingAmountUtilities.format(line.debit, this.format()),
            credit: line.credit == undefined ? '' : BookkeepingAmountUtilities.format(line.credit, this.format())
        };
    }

    private resolveLabel(fiscalYear: FiscalYearModel): string {
        return BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }
}