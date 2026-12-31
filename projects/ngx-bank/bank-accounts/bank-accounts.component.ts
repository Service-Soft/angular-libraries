import { Component, computed, inject, Signal, TemplateRef, viewChild } from '@angular/core';
import { BankAccountsLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { BadgeComponent } from '@service-soft/ui/badge';
import { TableCellContext } from '@service-soft/ui/table';

import { BankAccount } from './bank-account.entity';
import { BankAccountService } from './bank-account.service';

/**
 * The bank accounts of the api of provideBankConfig: `<ngx-bank-accounts />`. A table lists them by name, with their
 * IBAN in groups of four and whether they are closed, and its button adds one in a dialog. The browser checks the IBAN
 * for a typing error before the account is sent, and the api stores it in capitals and without spaces. A statement is
 * imported into the account of its IBAN, so an account is added before its first statement. A row opens its account in
 * a dialog, which renames it, and closes it once it isn't used anymore, or opens it again.
 */
@Component({
    selector: 'ngx-bank-accounts',
    templateUrl: './bank-accounts.component.html',
    imports: [BadgeComponent, EntityTableComponent],
    // here rather than in the root, so it reads with the BankService of the config of where it is used.
    providers: [BankAccountService],
    host: { class: 'block' }
})
export class BankAccountsComponent extends BankViewDirective {
    private readonly closedCell: Signal<TemplateRef<TableCellContext<BankAccount>>> = viewChild.required('closedCell');

    /**
     * The texts of the accounts.
     */
    protected readonly labels: BankAccountsLabels = this.config.labels.accounts;

    /**
     * Reads, adds and changes the accounts.
     */
    protected readonly service: BankAccountService = inject(BankAccountService);

    /**
     * The columns of the table, the IBAN in groups of four, and a badge of a closed account.
     */
    protected readonly columns: Signal<EntityTableColumnInput<BankAccount>[]> = computed(() => [
        'name',
        { key: 'iban', value: account => this.formatIban(account.iban) },
        'currency',
        {
            key: 'closedAt',
            label: this.labels.status,
            value: account => account.closedAt == undefined ? '' : this.labels.closed,
            cell: this.closedCell()
        }
    ]);
}