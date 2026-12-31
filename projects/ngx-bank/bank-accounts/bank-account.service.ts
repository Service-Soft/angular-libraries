import { inject, Injectable } from '@angular/core';
import { BankIbanUtilities, BankService } from '@service-soft/ngx-bank/api';
import { EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { FilterConfig, OrderConfig, PaginationResult } from 'zibri-contract';

import { BankAccount } from './bank-account.entity';

/**
 * The bank accounts for the table and the dialog of ngx-entity, at the accounts route of the api of provideBankConfig.
 * The route answers every account at once, by name, so the table pages them in the browser. An account is added and
 * changed through the BankService, so the other views load again with it. `ngx-bank-accounts` provides its own; provide
 * it in the providers of a component of yours to use it there.
 */
@Injectable()
export class BankAccountService extends EntityService<BankAccount> {
    private readonly bankService: BankService = inject(BankService);

    /**
     * The class of the accounts, whose decorators describe them.
     */
    readonly entity: EntityClass<BankAccount> = BankAccount;

    /**
     * The url of the accounts route, from provideBankConfig.
     */
    readonly baseUrl: string = this.bankService.resolveAccountsUrl();

    /**
     * The route answers every account at once.
     */
    override readonly paged: boolean = false;

    /**
     * Resolves a page of the accounts, each with its IBAN grouped in fours, as people read it, like in the dialog of an
     * account, which shows it without letting it change.
     * @param query - The page, its size, and what the list is filtered by.
     * @returns The accounts of the page and how many there are.
     */
    override async resolvePage(
        query: EntityPageQuery<BankAccount, FilterConfig<BankAccount>, OrderConfig<BankAccount>>
    ): Promise<PaginationResult<BankAccount>> {
        const page: PaginationResult<BankAccount> = await super.resolvePage(query);
        for (const account of page.items) {
            account.iban = BankIbanUtilities.format(account.iban);
        }
        return page;
    }

    /**
     * Adds an account through the BankService. Rejects with the error of the request when the api refuses it, like for
     * an IBAN the tenant has an account of already.
     * @param values - The IBAN, the name and the currency, which the form requires.
     * @returns The account added, with its IBAN as the api stores it.
     */
    override async create(values: Partial<BankAccount>): Promise<BankAccount> {
        return await this.bankService.createAccount({
            iban: BankIbanUtilities.normalize(values.iban ?? ''),
            name: (values.name ?? '').trim(),
            currency: values.currency ?? ''
        });
    }

    /**
     * Changes an account through the BankService: its name, and when it was closed. The IBAN and the currency stay, as
     * its statements are of them.
     * @param original - The account as it was loaded.
     * @param current - The account with the changes, like closedAt set to close it or null to open it again.
     * @returns The account as the api saved it.
     */
    override async update(original: BankAccount, current: Partial<BankAccount>): Promise<BankAccount> {
        const { name, closedAt } = EntityUtilities.resolveChanges(this.entity, original, current);
        return await this.bankService.updateAccount(original.id, { name, closedAt });
    }
}