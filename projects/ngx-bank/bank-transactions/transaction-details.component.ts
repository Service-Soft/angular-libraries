import { Component, computed, ErrorHandler, inject, input, InputSignal, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ApprovalRequestService } from '@service-soft/ngx-approval-requests/api';
import { BankAmountUtilities, BankFile, BankFileUtilities, BankMatchTarget, BankMatchUtilities, BankTransactionsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { BankMatchingComponent } from '@service-soft/ngx-bank/bank-matching';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DetailsComponent, SummaryComponent } from '@service-soft/ui/details';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ApprovalRequestDetailsModel, BankMatchModel, BankTransactionModel } from 'zibri-contract';

import { TransactionMatchGroupView } from './transaction-match-group-view.model';
import { TransactionMatchView } from './transaction-match-view.model';
import { TransactionMatchComponent } from './transaction-match.component';

/**
 * What the matches of the transaction load for: the transaction, and the changes and decisions of the app, after which
 * they load again.
 */
type MatchesParams = {
    /**
     * The id of the transaction.
     */
    transactionId: string,
    /**
     * The revision of the BankService.
     */
    revision: number,
    /**
     * The last decision of the ApprovalRequestService, like on a suggestion reviewed in the matching.
     */
    decision: ApprovalRequestDetailsModel | undefined
};

/**
 * What the targets and the people of the matches are called, by the id of the match.
 */
type MatchNames = Map<string, MatchName>;

/**
 * What the target and the person of a match are called.
 */
type MatchName = {
    /**
     * What the target is called.
     */
    target: string,
    /**
     * Who confirmed the match.
     */
    confirmedBy: string,
    /**
     * The url of the document of the target, undefined for one without a document or that couldn't be loaded.
     */
    fileUrl: string | undefined,
    /**
     * The currency of the target, for an expense that could be loaded.
     */
    currency: string | undefined
};

/**
 * A transaction opened from the transactions: what the bank says of it, its matches, each reversed after a
 * confirmation, and its matching. Only used by the transactions.
 */
@Component({
    selector: 'ngx-bank-transaction-details',
    templateUrl: './transaction-details.component.html',
    imports: [
        BankMatchingComponent,
        DataListComponent,
        DetailsComponent,
        HeadingComponent,
        LoadingDirective,
        SummaryComponent,
        TransactionMatchComponent
    ],
    host: { class: 'grid gap-6' }
})
export class TransactionDetailsComponent extends BankViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    /**
     * The transaction.
     */
    readonly transaction: InputSignal<BankTransactionModel> = input.required<BankTransactionModel>();

    /**
     * The level of the headings of its sections.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The texts of the transactions.
     */
    protected readonly labels: BankTransactionsLabels = this.config.labels.transactions;

    // the matches of this one transaction, which the list of the transactions doesn't load.
    private readonly loadedMatches: ResourceRef<BankMatchModel[] | undefined> = resource({
        params: (): MatchesParams => ({
            transactionId: this.transaction().id,
            revision: this.bankService.revision(),
            decision: this.approvalRequestService.lastDecision()
        }),
        loader: async ({ params }) => await this.bankService.resolveMatches(params.transactionId)
    });

    private readonly matchList: Signal<BankMatchModel[] | undefined> = computed(() => {
        return this.loadedMatches.hasValue() ? this.loadedMatches.value() : undefined;
    });

    /**
     * Whether the matches are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.loadedMatches.isLoading());

    /**
     * Whether the matches couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.loadedMatches.error() != undefined);

    /**
     * Whether its matches leave something of the transaction to match, so the matching shows. Unknown, and so false,
     * until they first loaded, and what it was while they load again, so the matching neither flashes up nor loses
     * what it announced. Reversing a match opens it again.
     */
    protected readonly showsMatching: Signal<boolean> = linkedSignal<BankMatchModel[] | undefined, boolean>({
        source: () => this.matchList(),
        computation: (matches, previous) => matches == undefined
            ? previous?.value ?? false
            : Number(BankMatchUtilities.resolveOpenAmount(this.transaction(), matches)) !== 0
    });

    /**
     * What the bank says of the transaction, and what of it its matches leave open once they are loaded.
     */
    protected readonly details: Signal<DataListItem[]> = computed(() => {
        const transaction: BankTransactionModel = this.transaction();
        const matches: BankMatchModel[] | undefined = this.matchList();
        return [
            { label: this.commonLabels.amount, value: this.formatAmount(transaction.amount, transaction.currency) },
            ...this.toItem(this.labels.instructedAmount, transaction.instructedAmount == undefined || transaction.instructedCurrency == undefined
                ? undefined
                : this.formatAmount(
                    BankAmountUtilities.getSigned(transaction.instructedAmount, transaction.amount),
                    transaction.instructedCurrency
                )),
            ...this.toItem(this.commonLabels.openAmount, matches == undefined
                ? undefined
                : this.formatAmount(
                    BankAmountUtilities.getSigned(BankMatchUtilities.resolveOpenAmount(transaction, matches), transaction.amount),
                    transaction.currency
                )),
            { label: this.commonLabels.bookingDate, value: this.formatDay(transaction.bookingDate) },
            ...this.toItem(
                this.commonLabels.valueDate,
                transaction.valueDate == undefined ? undefined : this.formatDay(transaction.valueDate)
            ),
            ...this.toItem(this.commonLabels.counterparty, transaction.counterpartyName),
            ...this.toItem(this.commonLabels.counterpartyIban, transaction.counterpartyIban == undefined
                ? undefined
                : this.formatIban(transaction.counterpartyIban)),
            ...this.toItem(this.commonLabels.remittanceInformation, transaction.remittanceInformation),
            ...this.toItem(this.commonLabels.endToEndId, transaction.endToEndId),
            ...this.toItem(this.commonLabels.bankReference, transaction.bankReference)
        ];
    });

    private readonly names: ResourceRef<MatchNames | undefined> = resource({
        params: () => this.matchList(),
        loader: async ({ params }) => await this.resolveNames(params)
    });

    /**
     * The matches of the transaction, the latest confirmed first.
     */
    protected readonly matches: Signal<TransactionMatchView[]> = computed(() => {
        const matches: BankMatchModel[] = this.matchList() ?? [];
        const names: MatchNames = (this.names.hasValue() ? this.names.value() : undefined) ?? new Map<string, MatchName>();
        return matches.map(match => this.toMatchView(match, matches, names.get(match.id)));
    });

    /**
     * The lines of the matches, in their order: a match reversed folds together with its reversal, which cancel each
     * other out, so what still counts stands out. The books keep both, as a posted entry is never deleted.
     */
    protected readonly matchGroups: Signal<TransactionMatchGroupView[]> = computed(() => {
        const matches: BankMatchModel[] = this.matchList() ?? [];
        const views: Map<string, TransactionMatchView> = new Map(this.matches().map(view => [view.id, view]));
        const groups: TransactionMatchGroupView[] = [];
        for (const match of matches) {
            const view: TransactionMatchView | undefined = views.get(match.id);
            // a reversal shows in the line of the match it reversed
            if (view == undefined || matches.some(original => original.id === match.reversesMatchId)) {
                continue;
            }
            const reversal: BankMatchModel | undefined = matches.find(candidate => candidate.reversesMatchId === match.id);
            const reversalView: TransactionMatchView | undefined = reversal == undefined ? undefined : views.get(reversal.id);
            groups.push(reversalView == undefined
                ? { id: match.id, summary: undefined, matches: [view] }
                : {
                    id: match.id,
                    summary: this.labels.reversedMatch(view.targetType, view.target, view.amount),
                    matches: [reversalView, view]
                });
        }
        return groups;
    });

    /**
     * What the view last said about a reversal, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Reverses a match from the question that confirms it, and says so once it is reversed. The matches and the
     * transactions then load again, with the reversal.
     * @param match - The match.
     */
    protected async reverse(match: TransactionMatchView): Promise<void> {
        this.announcement.set('');
        const reversed: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            ...this.config.reverseMatchConfirmDialogData,
            run: async () => await this.bankService.reverseMatch(match.id)
        });
        if (reversed) {
            this.announcement.set(this.labels.matchReversed(match.target));
        }
    }

    /**
     * Downloads the document of the target of a match, like the pdf of an invoice.
     * @param match - The match.
     */
    protected async download(match: TransactionMatchView): Promise<void> {
        const name: MatchName | undefined = this.names.hasValue() ? this.names.value()?.get(match.id) : undefined;
        try {
            const file: BankFile | undefined = await this.bankService.resolveTargetFile({ name: match.target, fileUrl: name?.fileUrl });
            if (file != undefined) {
                BankFileUtilities.save(file);
            }
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }

    private async resolveNames(matches: BankMatchModel[]): Promise<MatchNames> {
        const [targets, people] = await Promise.all([
            this.bankService.resolveTargets(matches),
            Promise.all(matches.map(
                async match => await this.approvalRequestService.resolveActorName(match.confirmedBy, match.confirmedByKind)
            ))
        ]);
        return new Map(matches.map((match, index): [string, MatchName] => {
            const target: BankMatchTarget | undefined = targets.get(match.targetId);
            return [
                match.id,
                {
                    target: target?.name ?? match.targetId,
                    confirmedBy: people[index] ?? match.confirmedBy,
                    fileUrl: target?.fileUrl,
                    currency: target?.currency
                }
            ];
        }));
    }

    private toMatchView(match: BankMatchModel, matches: BankMatchModel[], name: MatchName | undefined): TransactionMatchView {
        const isReversal: boolean = match.reversesMatchId != undefined;
        const isReversed: boolean = matches.some(candidate => candidate.reversesMatchId === match.id);
        const target: string = name?.target ?? match.targetId;
        return {
            id: match.id,
            targetType: this.commonLabels.targetTypes[match.targetType],
            target,
            amount: this.formatAmount(match.amount, match.currency),
            difference: match.difference == undefined ? undefined : this.formatAmount(match.difference, match.currency),
            targetAmount: match.targetAmount == undefined || name?.currency == undefined
                ? undefined
                : this.formatAmount(match.targetAmount, name.currency),
            confirmed: this.labels.confirmedBy(name?.confirmedBy ?? match.confirmedBy, this.formatDate(match.confirmedAt)),
            badge: this.resolveBadge(isReversal, isReversed),
            canReverse: !isReversal && !isReversed,
            reverseLabel: this.labels.reverseMatch(target),
            hasDocument: name?.fileUrl != undefined,
            documentLabel: this.labels.documentOf(target)
        };
    }

    private resolveBadge(isReversal: boolean, isReversed: boolean): string | undefined {
        if (isReversal) {
            return this.labels.reversal;
        }
        return isReversed ? this.labels.reversed : undefined;
    }

    private toItem(label: string, value: string | null | undefined): DataListItem[] {
        return value == undefined || value === '' ? [] : [{ label, value }];
    }
}