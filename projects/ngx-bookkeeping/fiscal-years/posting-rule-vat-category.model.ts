import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { PostingRuleVatCategoryAccountModel } from 'zibri-contract';

/**
 * A posting rule by VAT category and rate, like of the revenue, as a row of the form of the posting rules: a new one is
 * of the standard rate, at 19 %.
 */
export class PostingRuleVatCategory implements PostingRuleVatCategoryAccountModel {
    /**
     * The code of the VAT category, like S for the standard rate.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.vatCategory,
        displayStyle: 'dropdown',
        options: () => Object.entries(inject(BOOKKEEPING_CONFIG).labels.fiscalYears.vatCategories)
            .map(([value, label]) => ({ label, value })),
        default: 'S',
        defaultWidths: [4, 4, 12]
    })
    categoryCode!: string;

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
        defaultWidths: [5, 5, 12]
    })
    accountId!: string;
}