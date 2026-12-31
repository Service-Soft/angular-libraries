import { Component, computed, ErrorHandler, inject, Injector, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BankStatementsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { BankAccountModel } from 'zibri-contract';

import { BankStatementDialogData } from './bank-statement-dialog-data.model';
import { BankStatementDialogComponent } from './bank-statement-dialog.component';
import { BankStatement } from './bank-statement.entity';
import { BankStatementService } from './bank-statement.service';

/**
 * The statements of the bank accounts of the api of provideBankConfig: `<ngx-bank-statements />`. A table lists the
 * statements of every account, the latest period first, with their opening and closing balances. While more than one
 * account is in use, a column says which account each is of and filters by it; with one, the statements of a closed
 * account come after, as they are older. A statement opened from the table shows in a dialog, with the transactions
 * first imported with it.
 */
@Component({
    selector: 'ngx-bank-statements',
    templateUrl: './bank-statements.component.html',
    imports: [EmptyStateComponent, EntityTableComponent],
    // here rather than in the root, so it reads with the BankService of the config of where it is used.
    providers: [BankStatementService],
    host: { class: 'block' }
})
export class BankStatementsComponent extends BankViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    // the dialogs inject from it, so they read with the services of where the view is, its route included.
    private readonly injector: Injector = inject(Injector);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * The texts of the statements.
     */
    protected readonly labels: BankStatementsLabels = this.config.labels.statements;

    /**
     * Reads the statements.
     */
    protected readonly service: BankStatementService = inject(BankStatementService);

    /**
     * How many statements a page has.
     */
    protected readonly pageSize: WritableSignal<number> = signal(this.config.pageSize);

    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => {
            try {
                return await this.bankService.resolveAccounts();
            }
            catch (error) {
                this.errorHandler.handleError(error);
                throw error;
            }
        }
    });

    private readonly accountList: Signal<BankAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * Whether the tenant has a bank account, undefined until the accounts loaded.
     */
    protected readonly hasAccounts: Signal<boolean | undefined> = this.resolveHasAccounts(this.accounts);

    /**
     * Whether the accounts couldn't be loaded, which went to the ErrorHandler. The statements still show, without the
     * column of their account.
     */
    protected readonly accountsFailed: Signal<boolean> = computed(() => this.accounts.error() != undefined);

    /**
     * The columns of the table: the account only while more than one is in use, as it tells nothing apart otherwise.
     */
    protected readonly columns: Signal<EntityTableColumnInput<BankStatement>[]> = computed(() => {
        const accounts: BankAccountModel[] = this.accountList();
        return [
            'bankStatementId',
            ...this.resolveSeveralInUse(accounts) ? [this.resolveAccountColumn(accounts)] : [],
            { key: 'periodEnd', value: statement => this.formatPeriod(statement.periodStart, statement.periodEnd) },
            { key: 'openingBalance', value: statement => this.formatAmount(statement.openingBalance, statement.currency), align: 'end' },
            { key: 'closingBalance', value: statement => this.formatAmount(statement.closingBalance, statement.currency), align: 'end' },
            { key: 'importedAt', value: statement => this.formatDate(statement.importedAt) }
        ];
    });

    /**
     * Opens a statement of the table in a dialog, wide enough for its transactions.
     * @param statement - The statement.
     */
    protected open(statement: BankStatement): void {
        const account: BankAccountModel | undefined = this.accountList().find(candidate => candidate.id === statement.accountId);
        const data: BankStatementDialogData = { statement, account };
        this.dialogService.open(BankStatementDialogComponent, data, { size: 'lg', injector: this.injector });
    }

    // the name of the account in its cell, which keeps the column narrow, and with its IBAN in the options of its
    // filter, where two accounts of the same name are told apart
    private resolveAccountColumn(accounts: BankAccountModel[]): EntityTableColumnInput<BankStatement> {
        const options: InputOption<string>[] = accounts.map(account => ({
            label: `${account.name} (${this.formatIban(account.iban)})`,
            value: account.id
        }));
        return {
            key: 'accountId',
            value: statement => accounts.find(account => account.id === statement.accountId)?.name ?? '',
            filter: { options: () => Promise.resolve(options) }
        };
    }
}