import { booleanAttribute, Component, computed, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, model, ModelSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ApprovalRequestService } from '@service-soft/ngx-approval-requests/api';
import { BankDayUtilities, BankStatementUploadLabels, BankTransactionsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { InputDateRange } from '@service-soft/ui/input-date-range';
import { TableActionsComponent, TableColumn, TableComponent, TableFilters } from '@service-soft/ui/table';
import { ApprovalRequestDetailsModel, BankAccountModel, BankTransactionDetailsModel, BankTransactionMatchStatus, BankTransactionModel, BankTransactionQueryModel, PaginationResult } from 'zibri-contract';

import { TransactionDialogData } from './transaction-dialog-data.model';
import { TransactionDialogComponent } from './transaction-dialog.component';
import { TransactionMatchStatus } from './transaction-match-status.type';
import { TransactionRowView } from './transaction-row-view.model';

/**
 * Every match status, in the order the filter of the status offers them.
 */
const MATCH_STATUSES: BankTransactionMatchStatus[] = [
    BankTransactionMatchStatus.OPEN,
    BankTransactionMatchStatus.AWAITING_APPROVAL,
    BankTransactionMatchStatus.MATCHED
];

/**
 * What the transactions load: the page and the filters of the api, and the changes and decisions of the app, after
 * which they load again.
 */
type TransactionsParams = BankTransactionQueryModel & {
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
 * The transactions of the bank accounts of the api of provideBankConfig: `<ngx-bank-transactions />`. A table lists
 * the transactions booked in a period, the current month at first or the one of `[(period)]`, the latest first, a page
 * at a time, each with how far its matching is, as the api answers them. The filters are in the headers of the
 * columns: the period in the one of the booking date, the match statuses of `[(status)]` in the one of the status, and,
 * while more than one account is in use, the account in a column of its own. A transaction opened from the table shows, in a dialog,
 * what the bank says of it and its matches, each reversed after a confirmation, and the matching of
 * `@service-soft/ngx-bank/bank-matching` below.
 */
@Component({
    selector: 'ngx-bank-transactions',
    templateUrl: './bank-transactions.component.html',
    imports: [
        ButtonComponent,
        EmptyStateComponent,
        TableActionsComponent,
        TableComponent
    ],
    host: { class: 'block' }
})
export class BankTransactionsComponent extends BankViewDirective {
    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    private readonly dialogService: DialogService = inject(DialogService);

    // the dialogs inject from it, so they read with the services of where the view is, its route included.
    private readonly injector: Injector = inject(Injector);

    /**
     * The days whose transactions show, the current month by default, in the time zone of the browser, as the date
     * inputs of ui hold them. A day left out limits nothing, and `'all'` shows every day, like from the query of a link,
     * `?period=all`.
     */
    readonly period: ModelSignal<InputDateRange | 'all' | undefined> = model<InputDateRange | 'all' | undefined>(this.getCurrentMonth());

    /**
     * The match statuses whose transactions show, every one for none. One or several, like from the query of a link:
     * `?status=OPEN` for those a person still has to match, `?status=OPEN&status=AWAITING_APPROVAL` for every one
     * with something left to match. The transactionStatusFilter of provideBankConfig by default, every one.
     */
    readonly status: ModelSignal<BankTransactionMatchStatus[] | BankTransactionMatchStatus | undefined>
        = model<BankTransactionMatchStatus[] | BankTransactionMatchStatus | undefined>(this.config.transactionStatusFilter);

    /**
     * Whether only the first page shows, by the filters of the inputs, without the filters to choose, the pages and
     * opening a transaction, like on a dashboard that links to the whole list. The compactTransactions of
     * provideBankConfig by default, false.
     */
    readonly compact: InputSignalWithTransform<boolean, unknown> = input(this.config.compactTransactions, { transform: booleanAttribute });

    /**
     * Whether the user may import a statement, which a button above the filters then opens in a dialog, false by
     * default. Bind it to the permission of the api, which checks it again, like from a resolver of the route with
     * `withComponentInputBinding()`.
     */
    readonly canImport: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * How many transactions a page has. The default comes from provideBankConfig.
     */
    readonly pageSize: InputSignal<number | undefined> = input<number>();

    /**
     * The period shown: the current month for none, as a router binding its data to the inputs of a routed view, with
     * `withComponentInputBinding()`, sets an input its route has no value of to undefined.
     */
    protected readonly shownPeriod: Signal<InputDateRange> = computed(() => {
        const period: InputDateRange | 'all' | undefined = this.period();
        return period === 'all' ? { start: undefined, end: undefined } : period ?? this.getCurrentMonth();
    });

    /**
     * The texts of the transactions.
     */
    protected readonly labels: BankTransactionsLabels = this.config.labels.transactions;

    /**
     * The texts of the import of a statement.
     */
    protected readonly uploadLabels: BankStatementUploadLabels = this.config.labels.upload;

    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => await this.bankService.resolveAccounts()
    });

    private readonly accountList: Signal<BankAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * Whether the tenant has a bank account, undefined until the accounts loaded.
     */
    protected readonly hasAccounts: Signal<boolean | undefined> = this.resolveHasAccounts(this.accounts);

    /**
     * Whether more than one account is in use, which the choice of the account only shows for.
     */
    protected readonly showsAccounts: Signal<boolean> = computed(() => this.resolveSeveralInUse(this.accountList()));

    /**
     * The accounts to filter by, each by its name and IBAN.
     */
    private readonly accountOptions: Signal<InputOption<string>[]> = computed(() => this.accountList().map(account => ({
        label: `${account.name} (${this.formatIban(account.iban)})`,
        value: account.id
    })));

    /**
     * The names of the accounts by their id.
     */
    private readonly accountNames: Signal<Map<string, string>> = computed(() => {
        return new Map(this.accountList().map(account => [account.id, account.name]));
    });

    /**
     * The id of the account whose transactions show, undefined for every account.
     */
    protected readonly accountId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The match statuses to filter by.
     */
    private readonly statusOptions: InputOption<BankTransactionMatchStatus>[] = [
        { label: this.labels.open, value: BankTransactionMatchStatus.OPEN },
        { label: this.labels.awaitingApproval, value: BankTransactionMatchStatus.AWAITING_APPROVAL },
        { label: this.labels.matched, value: BankTransactionMatchStatus.MATCHED }
    ];

    /**
     * The match statuses shown: those of the config for none, as a router binding its query sets an input its link has
     * no value of to undefined, without a value that is no match status, like from a link, in the order of the filter.
     */
    protected readonly shownStatus: Signal<BankTransactionMatchStatus[]> = computed(() => {
        const status: BankTransactionMatchStatus[] | BankTransactionMatchStatus = this.status() ?? this.config.transactionStatusFilter;
        return this.findStatuses(Array.isArray(status) ? status : [status]);
    });

    /**
     * The filters of the table, from the period, the match statuses and the account.
     */
    protected readonly filters: Signal<TableFilters> = computed(() => {
        const { start, end } = this.shownPeriod();
        const status: BankTransactionMatchStatus[] = this.shownStatus();
        const accountId: string | undefined = this.accountId();
        return {
            ...start == undefined && end == undefined ? {} : { bookingDate: { from: start, to: end } },
            ...accountId == undefined ? {} : { account: accountId },
            ...status.length === 0 ? {} : { status }
        };
    });

    /**
     * How many transactions a page of the table has.
     */
    protected readonly shownPageSize: WritableSignal<number> = linkedSignal(() => this.pageSize() ?? this.config.pageSize);

    /**
     * The page of the table. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.accountId(), this.shownPeriod(), this.shownStatus(), this.shownPageSize()],
        computation: () => 1
    });

    private readonly transactions: ResourceRef<PaginationResult<BankTransactionDetailsModel> | undefined> = resource({
        params: (): TransactionsParams => {
            const { start, end } = this.shownPeriod();
            const status: BankTransactionMatchStatus[] = this.shownStatus();
            return {
                page: this.page(),
                limit: this.shownPageSize(),
                accountId: this.accountId(),
                from: start == undefined ? undefined : BankDayUtilities.resolveDay(start),
                until: end == undefined ? undefined : BankDayUtilities.resolveDay(end),
                // every one is in one of them, so all of them filter nothing
                matchStatus: status.length === 0 || status.length === MATCH_STATUSES.length ? undefined : status,
                revision: this.bankService.revision(),
                decision: this.approvalRequestService.lastDecision()
            };
        },
        loader: async ({ params }) => await this.bankService.resolveTransactions(params)
    });

    private readonly transactionList: Signal<BankTransactionDetailsModel[]> = computed(() => {
        return this.transactions.hasValue() ? this.transactions.value()?.items ?? [] : [];
    });

    /**
     * How many transactions match the filters on all pages together.
     */
    protected readonly totalAmount: Signal<number> = computed(() => {
        // none in compact, which shows no pages
        return this.transactions.hasValue() && !this.compact() ? this.transactions.value()?.totalAmount ?? 0 : 0;
    });

    /**
     * Whether the accounts or the transactions are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.accounts.isLoading() || this.transactions.isLoading());

    /**
     * Whether the accounts or the transactions couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.accounts.error() != undefined || this.transactions.error() != undefined;
    });

    /**
     * The transactions of the page.
     */
    protected readonly rows: Signal<TransactionRowView[]> = computed(() => this.transactionList().map(details => this.toRow(details)));

    /**
     * The columns of the table, the account only while more than one is in use, and without their filters in compact.
     */
    protected readonly columns: Signal<TableColumn<TransactionRowView>[]> = computed(() => {
        const account: TableColumn<TransactionRowView> = {
            key: 'account',
            label: this.commonLabels.account,
            value: row => row.account,
            filter: { type: 'select', options: this.accountOptions() }
        };
        const columns: TableColumn<TransactionRowView>[] = [
            { key: 'bookingDate', label: this.commonLabels.bookingDate, value: row => row.bookingDate, filter: { type: 'dateRange' } },
            // with one account in use, the account tells nothing apart: those of a closed one are older
            ...this.showsAccounts() ? [account] : [],
            { key: 'counterparty', label: this.commonLabels.counterparty, value: row => row.counterparty },
            { key: 'remittanceInformation', label: this.commonLabels.remittanceInformation, value: row => row.remittanceInformation },
            { key: 'amount', label: this.commonLabels.amount, value: row => row.amount, align: 'end' },
            {
                key: 'status',
                label: this.labels.status,
                value: row => row.status,
                filter: { type: 'multiSelect', options: this.statusOptions }
            }
        ];
        return this.compact() ? columns.map(column => ({ ...column, filter: undefined })) : columns;
    });

    /**
     * Gets the key of a row of the table.
     * @param row - The row.
     * @returns The id of its transaction.
     */
    protected readonly getRowKey: (row: TransactionRowView) => string = row => row.id;

    /**
     * Opens a transaction of the table in a dialog, wide enough for its matching. It stays open while the table loads
     * again, so its matching keeps what it announced, like after a match was approved.
     * @param row - The row of the transaction.
     */
    protected open(row: TransactionRowView): void {
        const transaction: BankTransactionModel | undefined = this.transactionList()
            .find(details => details.transaction.id === row.id)?.transaction;
        if (transaction == undefined) {
            return;
        }
        const data: TransactionDialogData = { transaction, title: this.labels.transactionTitle(this.formatDay(transaction.bookingDate)) };
        this.dialogService.open(TransactionDialogComponent, data, { size: 'lg', injector: this.injector });
    }

    /**
     * Takes the filters the user changed in the headers of the columns: the period, every day for none, the account
     * and the match statuses.
     * @param filters - The filters of the table.
     */
    protected changeFilters(filters: TableFilters): void {
        const from: Date | undefined = this.findDate(filters['bookingDate'], 'from');
        const to: Date | undefined = this.findDate(filters['bookingDate'], 'to');
        this.period.set(from == undefined && to == undefined ? 'all' : { start: from, end: to });
        const account: unknown = filters['account'];
        this.accountId.set(typeof account === 'string' ? account : undefined);
        const status: unknown = filters['status'];
        this.status.set(Array.isArray(status) ? this.findStatuses(status) : []);
    }

    /**
     * Opens the import of a statement in a dialog, into the account filtered by. Its code loads only then.
     */
    protected async openImport(): Promise<void> {
        const { StatementUploadDialogComponent } = await import('@service-soft/ngx-bank/statement-upload');
        this.dialogService.open(StatementUploadDialogComponent, this.accountId(), { size: 'lg', injector: this.injector });
    }

    private findStatuses(values: unknown[]): BankTransactionMatchStatus[] {
        return MATCH_STATUSES.filter(status => values.includes(status));
    }

    private findDate(range: unknown, bound: 'from' | 'to'): Date | undefined {
        if (typeof range !== 'object' || range == undefined) {
            return undefined;
        }
        const value: unknown = Object.entries(range).find(([key]) => key === bound)?.[1];
        return value instanceof Date ? value : undefined;
    }

    private resolveStatus(details: BankTransactionDetailsModel): TransactionMatchStatus {
        const open: number = Number(details.openAmount);
        if (open === 0) {
            return 'matched';
        }
        if (details.awaitingApproval) {
            return 'awaitingApproval';
        }
        return open === Math.abs(Number(details.transaction.amount)) ? 'open' : 'partlyMatched';
    }

    private toRow(details: BankTransactionDetailsModel): TransactionRowView {
        const { transaction } = details;
        return {
            id: transaction.id,
            bookingDate: this.formatDay(transaction.bookingDate),
            account: this.accountNames().get(transaction.accountId) ?? '',
            counterparty: transaction.counterpartyName ?? '',
            remittanceInformation: transaction.remittanceInformation ?? '',
            amount: this.formatAmount(transaction.amount, transaction.currency),
            status: this.labels[this.resolveStatus(details)]
        };
    }

    private getCurrentMonth(): InputDateRange {
        const today: Date = new Date();
        return {
            start: new Date(today.getFullYear(), today.getMonth(), 1),
            end: new Date(today.getFullYear(), today.getMonth() + 1, 0)
        };
    }
}