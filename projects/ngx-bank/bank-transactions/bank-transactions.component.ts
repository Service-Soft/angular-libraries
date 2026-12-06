import { afterNextRender, booleanAttribute, Component, computed, ElementRef, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, model, ModelSignal, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { ApprovalRequestService } from '@service-soft/ngx-approval-requests/api';
import { BankAmountUtilities, BankDayUtilities, BankTransactionsLabels, BankViewDirective, TransactionApprovalFilter, TransactionStatusFilter } from '@service-soft/ngx-bank/api';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputDateRange, InputDateRangeComponent } from '@service-soft/ui/input-date-range';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { TableColumn, TableComponent } from '@service-soft/ui/table';
import { ApprovalRequestDetailsModel, BankAccountModel, BankTransactionDetailsModel, BankTransactionModel, BankTransactionQueryModel, BankTransactionStatus, PaginationResult } from 'zibri-contract';

import { TransactionDetailsComponent } from './transaction-details.component';
import { TransactionMatchStatus } from './transaction-match-status.type';
import { TransactionRowView } from './transaction-row-view.model';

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
 * the transactions of an account, or of every account, booked in a period, the current month at first or the one of
 * `[(period)]`, the latest first, a page at a time, each with what of it its matches leave open, and filters them by
 * whether something of them is open, as the api answers them. A transaction opened from the table shows what the bank
 * says of it and its matches, each reversed after a confirmation, and the matching of
 * `@service-soft/ngx-bank/bank-matching` below.
 */
@Component({
    selector: 'ngx-bank-transactions',
    templateUrl: './bank-transactions.component.html',
    imports: [
        EmptyStateComponent,
        HeadingComponent,
        InputDateRangeComponent,
        InputSelectComponent,
        TableComponent,
        TransactionDetailsComponent
    ],
    host: { class: 'block' }
})
export class BankTransactionsComponent extends BankViewDirective {
    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    private readonly injector: Injector = inject(Injector);

    private readonly transactionHeading: Signal<ElementRef<HTMLElement> | undefined> = viewChild(
        'transactionHeading',
        { read: ElementRef }
    );

    /**
     * The days whose transactions show, the current month by default, in the time zone of the browser, as the date
     * inputs of ui hold them. A day left out limits nothing, and `'all'` shows every day, like from the query of a link,
     * `?period=all`.
     */
    readonly period: ModelSignal<InputDateRange | 'all' | undefined> = model<InputDateRange | 'all' | undefined>(this.getCurrentMonth());

    /**
     * Which transactions show by their status, like from the query of a link, `?status=OPEN`. The
     * transactionStatusFilter of provideBankConfig by default, every one.
     */
    readonly status: ModelSignal<TransactionStatusFilter | undefined> = model<TransactionStatusFilter | undefined>(
        this.config.transactionStatusFilter
    );

    /**
     * Which transactions show by whether a match of them awaits an approval, like from the query of a link,
     * `?approval=none` for those a person still has to match together with `?status=OPEN`. The
     * transactionApprovalFilter of provideBankConfig by default, every one.
     */
    readonly approval: ModelSignal<TransactionApprovalFilter | undefined> = model<TransactionApprovalFilter | undefined>(
        this.config.transactionApprovalFilter
    );

    /**
     * Whether only the first page shows, by the filters of the inputs, without the filters to choose, the pages and
     * opening a transaction, like on a dashboard that links to the whole list. The compactTransactions of
     * provideBankConfig by default, false.
     */
    readonly compact: InputSignalWithTransform<boolean, unknown> = input(this.config.compactTransactions, { transform: booleanAttribute });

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
     * The level of the heading of an opened transaction.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of its sections.
     */
    protected readonly sectionLevel: HeadingLevel = this.getSectionLevel(this.config.headingLevel);

    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => await this.bankService.resolveAccounts()
    });

    private readonly accountList: Signal<BankAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * Whether the tenant has no bank account yet.
     */
    protected readonly hasNoAccounts: Signal<boolean> = computed(() => this.accounts.hasValue() && !this.accountList().length);

    /**
     * The accounts to filter by, every account first.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => [
        { label: this.commonLabels.allAccounts, value: '' },
        ...this.accountList().map(account => ({ label: `${account.name} (${this.formatIban(account.iban)})`, value: account.id }))
    ]);

    /**
     * The id of the account whose transactions show, an empty string for every account.
     */
    protected readonly accountId: WritableSignal<string | undefined> = signal('');

    /**
     * The statuses to filter by.
     */
    protected readonly statusOptions: InputOption<TransactionStatusFilter>[] = [
        { label: this.labels.allStatuses, value: 'all' },
        { label: this.labels.open, value: BankTransactionStatus.OPEN },
        { label: this.labels.matched, value: BankTransactionStatus.MATCHED }
    ];

    /**
     * The approvals to filter by.
     */
    protected readonly approvalOptions: InputOption<TransactionApprovalFilter>[] = [
        { label: this.labels.allApprovals, value: 'all' },
        { label: this.labels.awaitingApproval, value: 'pending' },
        { label: this.labels.notAwaitingApproval, value: 'none' }
    ];

    /**
     * The status filter shown: the one of the config for none, as a router binding its query sets an input its link
     * has no value of to undefined, and every transaction for a value that is no option, like from a link.
     */
    protected readonly shownStatus: Signal<TransactionStatusFilter> = computed(() => {
        return this.resolveFilter(this.statusOptions, this.status() ?? this.config.transactionStatusFilter);
    });

    /**
     * The approval filter shown: the one of the config for none, as a router binding its query sets an input its link
     * has no value of to undefined, and every transaction for a value that is no option, like from a link.
     */
    protected readonly shownApproval: Signal<TransactionApprovalFilter> = computed(() => {
        return this.resolveFilter(this.approvalOptions, this.approval() ?? this.config.transactionApprovalFilter);
    });

    /**
     * How many transactions a page of the table has.
     */
    protected readonly shownPageSize: WritableSignal<number> = linkedSignal(() => this.pageSize() ?? this.config.pageSize);

    /**
     * The page of the table. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.accountId(), this.shownPeriod(), this.shownStatus(), this.shownApproval(), this.shownPageSize()],
        computation: () => 1
    });

    private readonly transactions: ResourceRef<PaginationResult<BankTransactionDetailsModel> | undefined> = resource({
        params: (): TransactionsParams => {
            const { start, end } = this.shownPeriod();
            const accountId: string | undefined = this.accountId();
            const status: TransactionStatusFilter = this.shownStatus();
            const approval: TransactionApprovalFilter = this.shownApproval();
            return {
                page: this.page(),
                limit: this.shownPageSize(),
                accountId: accountId === '' ? undefined : accountId,
                from: start == undefined ? undefined : BankDayUtilities.resolveDay(start),
                until: end == undefined ? undefined : BankDayUtilities.resolveDay(end),
                status: status === 'all' ? undefined : status,
                awaitingApproval: approval === 'all' ? undefined : approval === 'pending',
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
     * The columns of the table.
     */
    protected readonly columns: TableColumn<TransactionRowView>[] = [
        { key: 'bookingDate', label: this.commonLabels.bookingDate, value: row => row.bookingDate },
        { key: 'counterparty', label: this.commonLabels.counterparty, value: row => row.counterparty },
        { key: 'remittanceInformation', label: this.commonLabels.remittanceInformation, value: row => row.remittanceInformation },
        { key: 'amount', label: this.commonLabels.amount, value: row => row.amount, align: 'end' },
        { key: 'openAmount', label: this.commonLabels.openAmount, value: row => row.openAmount, align: 'end' },
        { key: 'status', label: this.labels.status, value: row => row.status }
    ];

    /**
     * The transaction opened from the table, undefined while none is. It stays while the table loads again or shows
     * another page, so its matching keeps what it announced, like after a match was approved.
     */
    protected readonly opened: WritableSignal<BankTransactionModel | undefined> = signal(undefined);

    /**
     * Gets the key of a row of the table.
     * @param row - The row.
     * @returns The id of its transaction.
     */
    protected readonly getRowKey: (row: TransactionRowView) => string = row => row.id;

    /**
     * Opens a transaction of the table, whose heading then takes the focus.
     * @param row - The row of the transaction.
     */
    protected open(row: TransactionRowView): void {
        this.opened.set(this.transactionList().find(details => details.transaction.id === row.id)?.transaction);
        afterNextRender(() => this.transactionHeading()?.nativeElement.focus(), { injector: this.injector });
    }

    /**
     * Gets the heading of a transaction.
     * @param transaction - The transaction.
     * @returns Its heading, by the day it was booked on.
     */
    protected getTitle(transaction: BankTransactionModel): string {
        return this.labels.transactionTitle(this.formatDay(transaction.bookingDate));
    }

    private resolveFilter<T extends string>(options: InputOption<T>[], value: T | undefined): T | 'all' {
        return options.find(option => option.value === value)?.value ?? 'all';
    }

    private resolveStatus(details: BankTransactionDetailsModel): TransactionMatchStatus {
        const open: number = Number(details.openAmount);
        if (open === 0) {
            return 'matched';
        }
        return open === Math.abs(Number(details.transaction.amount)) ? 'open' : 'partlyMatched';
    }

    private toRow(details: BankTransactionDetailsModel): TransactionRowView {
        const { transaction, openAmount } = details;
        return {
            id: transaction.id,
            bookingDate: this.formatDay(transaction.bookingDate),
            counterparty: transaction.counterpartyName ?? '',
            remittanceInformation: transaction.remittanceInformation ?? '',
            amount: this.formatAmount(transaction.amount, transaction.currency),
            openAmount: this.formatAmount(BankAmountUtilities.getSigned(openAmount, transaction.amount), transaction.currency),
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