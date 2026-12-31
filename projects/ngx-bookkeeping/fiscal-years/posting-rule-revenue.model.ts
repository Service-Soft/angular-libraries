import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { PostingRuleRevenueAccountModel } from 'zibri-contract';

import { FiscalYearFormService } from './fiscal-year-form.service';
import { PostingRuleVatCategory } from './posting-rule-vat-category.model';

/**
 * A posting rule of the revenue, as a row of the form of the posting rules: one of a VAT category and rate, and for
 * something sold without VAT that isn't exempt also of only one kind of it, like a service for a business abroad.
 */
export class PostingRuleRevenue extends PostingRuleVatCategory implements PostingRuleRevenueAccountModel {
    /**
     * What it is the account of only, undefined for everything of its category that has no account of its own.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.saleKind,
        description: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.saleKindHint,
        required: false,
        display: rule => inject(FiscalYearFormService).resolveSaleKindOptions(rule.categoryCode).length > 0,
        displayStyle: 'dropdown',
        options: rule => inject(FiscalYearFormService).resolveSaleKindOptions(rule.categoryCode),
        defaultWidths: [12, 12, 12]
    })
    saleKind?: string;
}
