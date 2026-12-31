import { Component, computed, ErrorHandler, inject, input, InputSignal, model, ModelSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BankIbanUtilities, BankStatementsLabels, BankStatementUploadLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption, InputValidation } from '@service-soft/ui/input';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LocalTableColumn, LocalTableComponent } from '@service-soft/ui/local-table';
import { BankAccountModel, BankStatementImportModel, BankStatementModel } from 'zibri-contract';

import { ImportedStatementRowView } from './imported-statement-row-view.model';

/**
 * An account the chosen file has statements of.
 */
type FileAccount = {
    /**
     * Its IBAN, as the file names it.
     */
    iban: string,
    /**
     * The account of the tenant with that IBAN, undefined for none.
     */
    account: BankAccountModel | undefined
};

/**
 * The upload of a CAMT.053 file to the api of provideBankConfig: `<ngx-bank-statement-upload />`. It imports every
 * statement of the file, and then shows what was stored: the statements with their account, period and balances, and
 * how many statements and transactions were new or imported before. A file the api refuses, like one of an IBAN without
 * an account or a statement that doesn't continue the one before it, imports nothing, and the view shows the message of
 * the api.
 */
@Component({
    selector: 'ngx-bank-statement-upload',
    templateUrl: './statement-upload.component.html',
    imports: [
        ButtonComponent,
        DataListComponent,
        EmptyStateComponent,
        FormComponent,
        HeadingComponent,
        InputFileComponent,
        InputSelectComponent,
        LocalTableComponent
    ],
    host: { class: 'block' }
})
export class StatementUploadComponent extends BankViewDirective {
    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * The texts of the upload.
     */
    protected readonly labels: BankStatementUploadLabels = this.config.labels.upload;

    /**
     * The texts of the statements.
     */
    protected readonly statementLabels: BankStatementsLabels = this.config.labels.statements;

    // to choose the account, to name the account of each statement stored, and to know whether there is one to import
    // into.
    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => await this.bankService.resolveAccounts()
    });

    private readonly accountList: Signal<BankAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * Whether the tenant has a bank account, which no statement can be imported without, undefined until the accounts
     * loaded.
     */
    protected readonly hasAccounts: Signal<boolean | undefined> = this.resolveHasAccounts(this.accounts);

    /**
     * The account to import into, like the one a view shows, the first account for none. While the file names its
     * accounts, as a CAMT.053 file does, those are the ones it is imported into instead.
     */
    readonly accountId: ModelSignal<string | undefined> = model<string>();

    /**
     * The level of the heading of what was imported. The default comes from provideBankConfig.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * The accounts to choose from.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => this.accountList().map(
        account => ({ label: `${account.name} (${this.formatIban(account.iban)})`, value: account.id })
    ));

    /**
     * The file the user chose.
     */
    protected readonly files: WritableSignal<InputFileValue[]> = signal([]);

    // the IBANs of the accounts the statements of the chosen file are of, none for a file that names none.
    private readonly fileIbans: ResourceRef<string[] | undefined> = resource({
        params: () => this.files().find(value => value instanceof File),
        loader: async ({ params }) => BankIbanUtilities.findInCamt(await params.text())
    });

    // the accounts of the file by its IBANs, undefined for an IBAN without an account.
    private readonly fileAccounts: Signal<FileAccount[]> = computed(() => {
        const ibans: string[] = this.fileIbans.hasValue() ? this.fileIbans.value() ?? [] : [];
        return ibans.map(iban => ({ iban, account: this.accountList().find(account => account.iban === iban) }));
    });

    /**
     * Whether the file names its accounts, which then can't be chosen.
     */
    protected readonly accountFromFile: Signal<boolean> = computed(() => this.fileAccounts().length > 0);

    /**
     * The account shown: the one of the file, none while it has several, or else the one chosen.
     */
    protected readonly shownAccountId: Signal<string | undefined> = computed(() => {
        const fileAccounts: FileAccount[] = this.fileAccounts();
        if (fileAccounts.length) {
            return fileAccounts.length === 1 ? fileAccounts[0]?.account?.id : undefined;
        }
        return this.accountId() ?? this.accountList()[0]?.id;
    });

    /**
     * Whether the file is being imported.
     */
    protected readonly importing: WritableSignal<boolean> = signal(false);

    /**
     * What the last import stored, undefined before the first.
     */
    protected readonly result: WritableSignal<BankStatementImportModel | undefined> = signal(undefined);

    /**
     * What the view last said about an import, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * How many statements and transactions the last import stored and skipped.
     */
    protected readonly counts: Signal<DataListItem[]> = computed(() => {
        const result: BankStatementImportModel | undefined = this.result();
        if (result == undefined) {
            return [];
        }
        return [
            { label: this.labels.statementsImported, value: result.statements.length },
            { label: this.labels.transactionsImported, value: result.transactionCount },
            { label: this.labels.statementsSkipped, value: result.skippedStatementCount },
            { label: this.labels.transactionsSkipped, value: result.skippedTransactionCount }
        ];
    });

    /**
     * The statements the last import stored.
     */
    protected readonly rows: Signal<ImportedStatementRowView[]> = computed(() => {
        const accounts: Map<string, BankAccountModel> = new Map(
            this.accountList().map(account => [account.id, account])
        );
        return (this.result()?.statements ?? []).map(statement => this.toRow(statement, accounts.get(statement.accountId)));
    });

    /**
     * The columns of the table of the statements stored.
     */
    protected readonly columns: LocalTableColumn<ImportedStatementRowView>[] = [
        { key: 'account', label: this.commonLabels.account, value: row => row.account },
        { key: 'statement', label: this.statementLabels.statement, value: row => row.statement },
        { key: 'period', label: this.commonLabels.period, value: row => row.period },
        { key: 'openingBalance', label: this.commonLabels.openingBalance, value: row => row.openingBalance, align: 'end' },
        { key: 'closingBalance', label: this.commonLabels.closingBalance, value: row => row.closingBalance, align: 'end' }
    ];

    /**
     * Refuses a file with a statement of an IBAN the tenant has no account of, before it is sent.
     * @returns The error, or undefined for a file whose accounts all exist.
     */
    protected readonly fileValidation: InputValidation<InputFileValue[]> = () => {
        const missing: string | undefined = this.fileAccounts().find(fileAccount => fileAccount.account == undefined)?.iban;
        return missing == undefined ? undefined : this.labels.noAccountOfIban(this.formatIban(missing));
    };

    /**
     * Gets the key of a row of the table.
     * @param row - The row.
     * @returns The id of its statement.
     */
    protected readonly getRowKey: (row: ImportedStatementRowView) => string = row => row.id;

    /**
     * Imports the file, which the form only submits once the user chose one, and shows what was stored.
     */
    protected async import(): Promise<void> {
        const file: File | undefined = this.files().find(value => value instanceof File);
        if (file == undefined) {
            return;
        }
        this.importing.set(true);
        this.announcement.set('');
        try {
            const result: BankStatementImportModel = await this.bankService.importStatements(file);
            this.result.set(result);
            this.files.set([]);
            this.announcement.set(result.statements.length ? this.labels.imported : this.labels.nothingNew);
        }
        catch (error) {
            this.result.set(undefined);
            // handed on rather than thrown: nothing awaits the submit.
            this.errorHandler.handleError(error);
        }
        finally {
            this.importing.set(false);
        }
    }

    private toRow(statement: BankStatementModel, account: BankAccountModel | undefined): ImportedStatementRowView {
        return {
            id: statement.id,
            account: account == undefined ? statement.accountId : `${account.name} (${this.formatIban(account.iban)})`,
            statement: statement.bankStatementId,
            period: this.formatPeriod(statement.periodStart, statement.periodEnd),
            openingBalance: this.formatAmount(statement.openingBalance, statement.currency),
            closingBalance: this.formatAmount(statement.closingBalance, statement.currency)
        };
    }
}