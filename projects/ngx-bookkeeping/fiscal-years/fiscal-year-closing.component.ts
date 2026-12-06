import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, linkedSignal, LOCALE_ID, output, OutputEmitterRef, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingFiscalYearsLabels, BookkeepingFiscalYearUtilities, BookkeepingPosting, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingAccountModel,
    BookkeepingAccountType,
    BookkeepingClosingProposalModel,
    FiscalYearClosingResultModel,
    FiscalYearModel,
    FiscalYearReopeningResultModel,
    JournalEntryDetailsModel,
    NewJournalEntryLineModel } from 'zibri-contract';

import { ClosingProposalLineView } from './closing-proposal-line-view.model';
import { ClosingProposalView } from './closing-proposal-view.model';
import { ClosingProposalComponent } from './closing-proposal.component';
import { FiscalYearReopeningDialogData } from './fiscal-year-reopening-dialog-data.model';
import { FiscalYearReopeningDialogComponent } from './fiscal-year-reopening-dialog.component';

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
 * and closes it into the equity account the user chooses for its result, after confirming that as well. A refusal of
 * the api, like while a proposal isn't posted, shows its message. With `canReopen`, a closed fiscal year is reopened
 * in a dialog. Only used by the fiscal years.
 */
@Component({
    selector: 'ngx-fiscal-year-closing',
    templateUrl: './fiscal-year-closing.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        ClosingProposalComponent,
        FormComponent,
        HeadingComponent,
        InputSelectComponent,
        LoadingDirective
    ],
    host: { class: 'grid gap-3' }
})
export class FiscalYearClosingComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly injector: Injector = inject(Injector);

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
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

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
     * What the view says about a closed fiscal year.
     */
    protected readonly closedNote: Signal<string> = computed(() => {
        const closedAt: Date | null | undefined = this.fiscalYear().closedAt;
        return closedAt == undefined
            ? ''
            : this.labels.closedNote(BookkeepingDayUtilities.format(closedAt, this.config.dateFormat, this.locale));
    });

    private readonly proposals: ResourceRef<BookkeepingClosingProposalModel[] | undefined> = resource({
        params: (): ProposalsParams | undefined => this.isOpen()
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
        return new Map(this.accounts().map(account => [account.id, `${account.number} ${account.name}`]));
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
        .map(account => ({ label: `${account.number} ${account.name}`, value: account.id })));

    /**
     * The id of the account the result is carried into. It starts over with another fiscal year.
     */
    protected readonly resultAccountId: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: this.fiscalYearId,
        computation: () => undefined
    });

    /**
     * Whether a proposal is being posted or the fiscal year closed.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * What the view last said about a posting or the closing, or an empty string. It starts over with another fiscal
     * year.
     */
    protected readonly announcement: WritableSignal<string> = linkedSignal({ source: this.fiscalYearId, computation: () => '' });

    /**
     * Why the api refused a posting or the closing, or undefined while it refused none. It starts over with another
     * fiscal year.
     */
    protected readonly error: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: this.fiscalYearId,
        computation: () => undefined
    });

    /**
     * Posts a proposed entry, after the user confirmed it.
     * @param view - The proposal.
     */
    protected async post(view: ClosingProposalView): Promise<void> {
        await this.send(this.config.postProposalConfirmDialogData, async () => {
            const posted: JournalEntryDetailsModel = await this.bookkeepingService.postEntry(view.proposal.entry);
            // the proposals load again with the lastPosting of the service, without the one posted.
            this.announcement.set(this.labels.proposalPosted(posted.entry.sequence));
        });
    }

    /**
     * Closes the fiscal year into the result account, after the user confirmed it, which the form only submits with
     * one.
     */
    protected async close(): Promise<void> {
        const resultAccountId: string | undefined = this.resultAccountId();
        if (resultAccountId == undefined) {
            return;
        }
        await this.send(this.config.closeConfirmDialogData, async () => {
            const result: FiscalYearClosingResultModel = await this.bookkeepingService.closeFiscalYear(
                this.fiscalYear().id,
                { resultAccountId }
            );
            this.announcement.set(this.labels.closedResult(this.resolveLabel(result.fiscalYear), this.resolveLabel(result.nextFiscalYear)));
            this.closed.emit(result);
            // the form that had the focus is gone with the open fiscal year, and the message says what happened.
            afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
        });
    }

    /**
     * Opens the dialog that reopens the fiscal year, which asks why, and says once it did.
     */
    protected async reopen(): Promise<void> {
        const data: FiscalYearReopeningDialogData = {
            fiscalYear: this.fiscalYear(),
            fiscalYearLabel: this.resolveLabel(this.fiscalYear())
        };
        const result: FiscalYearReopeningResultModel | undefined = await this.dialogService
            .open<FiscalYearReopeningResultModel>(FiscalYearReopeningDialogComponent, data)
            .closed;
        if (result == undefined) {
            return;
        }
        this.error.set(undefined);
        this.announcement.set(this.labels.reopened(this.resolveLabel(result.fiscalYear)));
        this.reopened.emit(result);
        // the button that had the focus is gone with the closed fiscal year, and the message says what happened.
        afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
    }

    private async send(question: ConfirmDialogData, request: () => Promise<void>): Promise<void> {
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, question).closed;
        if (confirmed !== true) {
            return;
        }
        this.sending.set(true);
        this.announcement.set('');
        this.error.set(undefined);
        try {
            await request();
        }
        catch (error) {
            // a refusal of the api is the answer, like a proposal not posted yet. Anything else is a mistake, which goes
            // on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.sending.set(false);
        }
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