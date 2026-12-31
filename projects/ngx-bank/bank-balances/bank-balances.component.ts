import { Component, computed, resource, ResourceRef, Signal } from '@angular/core';
import { BankBalancesLabels, BankViewDirective } from '@service-soft/ngx-bank/api';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { LoadingDirective } from '@service-soft/ui/loading';
import { MetricComponent } from '@service-soft/ui/metric';
import { BankAccountModel, BankStatementModel } from 'zibri-contract';

import { BankBalance } from './bank-balance.model';

/**
 * The balances of the bank accounts of the api of provideBankConfig, like on a dashboard: `<ngx-bank-balances />`. Each
 * account in use shows the balance its latest statement closes with, and the day of it, as a statement is imported by
 * hand and the balance is as old as it. An account without a statement says so. A closed account doesn't show.
 */
@Component({
    selector: 'ngx-bank-balances',
    templateUrl: './bank-balances.component.html',
    imports: [EmptyStateComponent, LoadingDirective, MetricComponent],
    host: { class: 'block' }
})
export class BankBalancesComponent extends BankViewDirective {
    /**
     * The texts of the balances.
     */
    protected readonly labels: BankBalancesLabels = this.config.labels.balances;

    /**
     * The balances of the accounts in use, loaded again with every change of the bank, like an imported statement.
     */
    protected readonly balances: ResourceRef<BankBalance[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => {
            const accounts: BankAccountModel[] = (await this.bankService.resolveAccounts()).filter(account => account.closedAt == undefined);
            return await Promise.all(accounts.map(async account => await this.resolveBalance(account)));
        }
    });

    /**
     * Whether the balances couldn't be loaded.
     */
    protected readonly failed: Signal<boolean> = computed(() => this.balances.error() != undefined);

    // the statements come the latest period first, so the first is the one whose balance is the newest.
    private async resolveBalance(account: BankAccountModel): Promise<BankBalance> {
        const latest: BankStatementModel | undefined = (await this.bankService.resolveStatements({ page: 1, limit: 1, accountId: account.id })).items[0];
        const format: Intl.NumberFormatOptions = { style: 'currency', currency: latest?.currency ?? account.currency };
        return latest == undefined
            ? { accountId: account.id, name: account.name, format }
            : {
                accountId: account.id,
                name: account.name,
                // a number keeps every balance of a small company to the cent, see BankAmountUtilities.format
                amount: Number(latest.closingBalance),
                format,
                day: this.formatDay(latest.closingBalanceDate)
            };
    }
}