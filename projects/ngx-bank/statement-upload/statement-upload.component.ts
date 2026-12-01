import { Component, computed, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BankStatementsLabels, BankStatementUploadLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';
import { LocalTableColumn, LocalTableComponent } from '@service-soft/ui/local-table';
import { BankAccountModel, BankStatementImportModel, BankStatementModel } from 'zibri-contract';

import { ImportedStatementRowView } from './imported-statement-row-view.model';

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
        CalloutComponent,
        DataListComponent,
        FormComponent,
        HeadingComponent,
        InputFileComponent,
        LocalTableComponent
    ],
    host: { class: 'block' }
})
export class StatementUploadComponent extends BankViewDirective {
    /**
     * The texts of the upload.
     */
    protected readonly labels: BankStatementUploadLabels = this.config.labels.upload;

    /**
     * The texts of the statements.
     */
    protected readonly statementLabels: BankStatementsLabels = this.config.labels.statements;

    /**
     * The level of the heading of what was imported.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    // only to name the account of each statement stored.
    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => await this.bankService.resolveAccounts()
    });

    /**
     * The file the user chose.
     */
    protected readonly files: WritableSignal<InputFileValue[]> = signal([]);

    /**
     * Whether the file is being imported.
     */
    protected readonly importing: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the file, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly importError: WritableSignal<string | undefined> = signal(undefined);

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
            (this.accounts.hasValue() ? this.accounts.value() ?? [] : []).map(account => [account.id, account])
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
        this.importError.set(undefined);
        this.announcement.set('');
        try {
            const result: BankStatementImportModel = await this.bankService.importStatements(file);
            this.result.set(result);
            this.files.set([]);
            this.announcement.set(result.statements.length ? this.labels.imported : this.labels.nothingNew);
        }
        catch (error) {
            this.result.set(undefined);
            this.importError.set(this.resolveErrorMessage(error));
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