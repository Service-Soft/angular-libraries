import { afterNextRender, Component, computed, ElementRef, inject, Injector, linkedSignal, model, ModelSignal, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { ApprovalRequestService } from '@service-soft/ngx-approval-requests/api';
import { BankAmountUtilities, BankDayUtilities, BankTransactionsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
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
import { TransactionStatusFilter } from './transaction-status-filter.type';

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
     * inputs of ui hold them. A day left out limits nothing.
     */
    readonly period: ModelSignal<InputDateRange> = model<InputDateRange>(this.getCurrentMonth());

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
     * Which transactions show by their status, every one at first.
     */
    protected readonly status: WritableSignal<TransactionStatusFilter | undefined> = signal('all');

    /**
     * How many transactions a page of the table has.
     */
    protected readonly pageSize: WritableSignal<number> = linkedSignal(() => this.config.pageSize);

    /**
     * The page of the table. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.accountId(), this.period(), this.status(), this.pageSize()],
        computation: () => 1
    });

    private readonly transactions: ResourceRef<PaginationResult<BankTransactionDetailsModel> | undefined> = resource({
        params: (): TransactionsParams => {
            const { start, end } = this.period();
            const accountId: string | undefined = this.accountId();
            const status: TransactionStatusFilter | undefined = this.status();
            return {
                page: this.page(),
                limit: this.pageSize(),
                accountId: accountId === '' ? undefined : accountId,
                from: start == undefined ? undefined : BankDayUtilities.resolveDay(start),
                until: end == undefined ? undefined : BankDayUtilities.resolveDay(end),
                status: status === 'all' ? undefined : status,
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
        return this.transactions.hasValue() ? this.transactions.value()?.totalAmount ?? 0 : 0;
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
