import { afterNextRender, Component, computed, ElementRef, inject, Injector, linkedSignal, resource, ResourceRef, Signal, viewChild, WritableSignal } from '@angular/core';
import { BankStatementsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { TableColumn, TableComponent } from '@service-soft/ui/table';
import { BankAccountModel, BankStatementModel, BankTransactionDetailsModel, BankTransactionModel, PaginationResult } from 'zibri-contract';

import { StatementRowView } from './statement-row-view.model';
import { StatementTransactionRowView } from './statement-transaction-row-view.model';

/**
 * What the statements load: the account, the page, and the changes of the app, after which they load again.
 */
type StatementsParams = {
    /**
     * The id of the account.
     */
    accountId: string,
    /**
     * The page, from 1 on.
     */
    page: number,
    /**
     * How many statements a page has.
     */
    limit: number,
    /**
     * The revision of the BankService.
     */
    revision: number
};

/**
 * What the transactions of a statement load.
 */
type StatementTransactionsParams = {
    /**
     * The id of the statement.
     */
    statementId: string,
    /**
     * The page, from 1 on.
     */
    page: number,
    /**
     * How many transactions a page has.
     */
    limit: number
};

/**
 * The statements of a bank account of the api of provideBankConfig: `<ngx-bank-statements />`. A table lists the
 * statements of the account chosen, the first by name at first, the latest period first, with their opening and closing
 * balances. A statement opened from the table shows its period, balances and file, and the transactions first imported
 * with it.
 */
@Component({
    selector: 'ngx-bank-statements',
    templateUrl: './bank-statements.component.html',
    imports: [DataListComponent, EmptyStateComponent, HeadingComponent, InputSelectComponent, TableComponent],
    host: { class: 'block' }
})
export class BankStatementsComponent extends BankViewDirective {
    private readonly injector: Injector = inject(Injector);

    private readonly statementHeading: Signal<ElementRef<HTMLElement> | undefined> = viewChild('statementHeading', { read: ElementRef });

    /**
     * The texts of the statements.
     */
    protected readonly labels: BankStatementsLabels = this.config.labels.statements;

    /**
     * The level of the heading of an opened statement.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => await this.bankService.resolveAccounts()
    });

    private readonly accountList: Signal<BankAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * The accounts to choose from, by name.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => {
        return this.accountList().map(account => ({ label: `${account.name} (${this.formatIban(account.iban)})`, value: account.id }));
    });

    /**
     * Whether the tenant has no bank account yet.
     */
    protected readonly hasNoAccounts: Signal<boolean> = computed(() => this.accounts.hasValue() && !this.accountList().length);

    /**
     * The id of the account whose statements show: the first at first. It stays while it is one of the accounts.
     */
    protected readonly accountId: WritableSignal<string | undefined> = linkedSignal<BankAccountModel[], string | undefined>({
        source: this.accountList,
        computation: (accounts, previous) => {
            const isAccount: boolean = previous?.value != undefined && accounts.some(account => account.id === previous.value);
            return isAccount ? previous?.value : accounts[0]?.id;
        }
    });

    /**
     * How many statements and transactions a page has.
     */
    protected readonly pageSize: WritableSignal<number> = linkedSignal(() => this.config.pageSize);

    /**
     * The page of the statements. It starts over with another account.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({ source: this.accountId, computation: () => 1 });

    private readonly statements: ResourceRef<PaginationResult<BankStatementModel> | undefined> = resource({
        params: (): StatementsParams | undefined => {
            const accountId: string | undefined = this.accountId();
            return accountId == undefined
                ? undefined
                : { accountId, page: this.page(), limit: this.pageSize(), revision: this.bankService.revision() };
        },
        loader: async ({ params }) => await this.bankService.resolveStatements(params)
    });

    private readonly statementList: Signal<BankStatementModel[]> = computed(() => {
        return this.statements.hasValue() ? this.statements.value()?.items ?? [] : [];
    });

    /**
     * How many statements the account has on all pages together.
     */
    protected readonly totalAmount: Signal<number> = computed(() => {
        return this.statements.hasValue() ? this.statements.value()?.totalAmount ?? 0 : 0;
    });

    /**
     * Whether the accounts or the statements are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.accounts.isLoading() || this.statements.isLoading());

    /**
     * Whether the accounts or the statements couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.accounts, this.statements, this.transactions].some(loaded => loaded.error() != undefined);
    });

    /**
     * The statements of the page.
     */
    protected readonly rows: Signal<StatementRowView[]> = computed(() => this.statementList().map(statement => this.toRow(statement)));

    /**
     * The columns of the table of the statements.
     */
    protected readonly columns: TableColumn<StatementRowView>[] = [
        { key: 'statement', label: this.labels.statement, value: row => row.statement },
        { key: 'period', label: this.commonLabels.period, value: row => row.period },
        { key: 'openingBalance', label: this.commonLabels.openingBalance, value: row => row.openingBalance, align: 'end' },
        { key: 'closingBalance', label: this.commonLabels.closingBalance, value: row => row.closingBalance, align: 'end' },
        { key: 'importedAt', label: this.labels.importedAt, value: row => row.importedAt }
    ];

    /**
     * The statement opened from the table, undefined while none is. It closes with another account.
     */
    protected readonly statement: WritableSignal<BankStatementModel | undefined> = linkedSignal<
        string | undefined,
        BankStatementModel | undefined
    >({
        source: this.accountId,
        computation: () => undefined
    });

    /**
     * The page of the transactions of the statement. It starts over with another statement.
     */
    protected readonly transactionPage: WritableSignal<number> = linkedSignal({ source: this.statement, computation: () => 1 });

    private readonly transactions: ResourceRef<PaginationResult<BankTransactionDetailsModel> | undefined> = resource({
        params: (): StatementTransactionsParams | undefined => {
            const statement: BankStatementModel | undefined = this.statement();
            return statement == undefined ? undefined : { statementId: statement.id, page: this.transactionPage(), limit: this.pageSize() };
        },
        loader: async ({ params }) => await this.bankService.resolveTransactions(params)
    });

    /**
     * Whether the transactions of the statement are loading.
     */
    protected readonly transactionsLoading: Signal<boolean> = computed(() => this.transactions.isLoading());

    /**
     * How many transactions were first imported with the statement.
     */
    protected readonly transactionTotal: Signal<number> = computed(() => {
        return this.transactions.hasValue() ? this.transactions.value()?.totalAmount ?? 0 : 0;
    });

    /**
     * The transactions of the page.
     */
    protected readonly transactionRows: Signal<StatementTransactionRowView[]> = computed(() => {
        const page: BankTransactionDetailsModel[] = this.transactions.hasValue() ? this.transactions.value()?.items ?? [] : [];
        return page.map(details => this.toTransactionRow(details.transaction));
    });

    /**
     * The columns of the table of the transactions.
     */
    protected readonly transactionColumns: TableColumn<StatementTransactionRowView>[] = [
        { key: 'bookingDate', label: this.commonLabels.bookingDate, value: row => row.bookingDate },
        { key: 'counterparty', label: this.commonLabels.counterparty, value: row => row.counterparty },
        { key: 'remittanceInformation', label: this.commonLabels.remittanceInformation, value: row => row.remittanceInformation },
        { key: 'amount', label: this.commonLabels.amount, value: row => row.amount, align: 'end' }
    ];

    /**
     * What the opened statement holds beside its transactions.
     */
    protected readonly details: Signal<DataListItem[]> = computed(() => {
        const statement: BankStatementModel | undefined = this.statement();
        if (statement == undefined) {
            return [];
        }
        return [
            { label: this.commonLabels.period, value: this.formatPeriod(statement.periodStart, statement.periodEnd) },
            { label: this.commonLabels.openingBalance, value: this.formatAmount(statement.openingBalance, statement.currency) },
            { label: this.commonLabels.closingBalance, value: this.formatAmount(statement.closingBalance, statement.currency) },
            { label: this.labels.importedAt, value: this.formatDate(statement.importedAt) },
            { label: this.labels.format, value: statement.format },
            ...statement.file == undefined ? [] : [{ label: this.labels.file, value: statement.file.name }]
        ];
    });

    /**
     * Gets the key of a row of a table.
     * @param row - The row.
     * @returns The id of its statement or transaction.
     */
    protected readonly getRowKey: (row: StatementRowView | StatementTransactionRowView) => string = row => row.id;

    /**
     * Opens a statement of the table, whose heading then takes the focus.
     * @param row - The row of the statement.
     */
    protected open(row: StatementRowView): void {
        this.statement.set(this.statementList().find(statement => statement.id === row.id));
        afterNextRender(() => this.statementHeading()?.nativeElement.focus(), { injector: this.injector });
    }

    private toRow(statement: BankStatementModel): StatementRowView {
        return {
            id: statement.id,
            statement: statement.bankStatementId,
            period: this.formatPeriod(statement.periodStart, statement.periodEnd),
            openingBalance: this.formatAmount(statement.openingBalance, statement.currency),
            closingBalance: this.formatAmount(statement.closingBalance, statement.currency),
            importedAt: this.formatDate(statement.importedAt)
        };
    }

    private toTransactionRow(transaction: BankTransactionModel): StatementTransactionRowView {
        return {
            id: transaction.id,
            bookingDate: this.formatDay(transaction.bookingDate),
            counterparty: transaction.counterpartyName ?? '',
            remittanceInformation: transaction.remittanceInformation ?? '',
            amount: this.formatAmount(transaction.amount, transaction.currency)
        };
    }
}