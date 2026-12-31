import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { PostingRuleTaxAccountModel } from 'zibri-contract';

/**
 * A posting rule by VAT rate, like of the output tax, as a row of the form of the posting rules: a new one is at 19 %.
 */
export class PostingRuleTax implements PostingRuleTaxAccountModel {
    /**
     * The VAT rate in percent.
     */
    @Property.number({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.vatRate,
        min: 0,
        default: 19,
        defaultWidths: [3, 3, 12]
    })
    rate!: number;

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
        defaultWidths: [9, 9, 12]
    })
    accountId!: string;
}