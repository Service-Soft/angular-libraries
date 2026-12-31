import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { PostingRuleBankAccountModel } from 'zibri-contract';

import { FiscalYearFormService } from './fiscal-year-form.service';

/**
 * The account of the books of a bank account of the app, as a row of the form of the posting rules.
 */
export class PostingRuleBankAccount implements PostingRuleBankAccountModel {
    /**
     * The id of the bank account, one of `resolveBankAccounts` of the config.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.bankAccount,
        displayStyle: 'dropdown',
        options: () => inject(FiscalYearFormService).bankAccountOptions(),
        defaultWidths: [6, 6, 12]
    })
    bankAccountId!: string;

    /**
     * The id of the account, an open one.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.common.account,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        // the open accounts, and the one of the rule, also when it was closed since
        loadOptions: async rule => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rule.accountId
        ),
        defaultWidths: [6, 6, 12]
    })
    accountId!: string;
}