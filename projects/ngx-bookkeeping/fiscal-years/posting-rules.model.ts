import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingFiscalYearsLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { PropertyPosition, Property } from '@service-soft/ngx-entity/entity';
import { BookkeepingConformanceAccountsModel, PostingRulesModel } from 'zibri-contract';

import { FiscalYearFormService } from './fiscal-year-form.service';
import { PostingRuleBankAccount } from './posting-rule-bank-account.model';
import { PostingRuleFixedAssetAccounts } from './posting-rule-fixed-asset-accounts.model';
import { PostingRuleRevenue } from './posting-rule-revenue.model';
import { PostingRuleTax } from './posting-rule-tax.model';
import { PostingRuleVatCategory } from './posting-rule-vat-category.model';

/**
 * Where the posting rules show in the form of a fiscal year: on a tab of their own, after its details.
 */
export const POSTING_RULES_POSITION: PropertyPosition = { tab: 2, tabName: () => getLabels().postingRules };

/**
 * The posting rules of a fiscal year as its forms show them: the accounts the automatic postings of invoices, expenses
 * and bank matches are posted on. A select of an open account for the receivables and the payables, and lists of rules
 * the user adds to and removes from: the revenue and the purchases of self-billed invoices by VAT category and rate,
 * the output tax, the input tax, both also while they aren't due yet, and the payment differences by rate, the accounts
 * VAT is settled with the tax office on, and the account of each bank account of
 * `resolveBankAccounts` of the config. What the api requires on its own is required, and only the rules that apply
 * show, both by the FiscalYearFormService the form is in. The accounts the conformances ask for are added by the
 * service, which knows their forms.
 */
export class PostingRules implements PostingRulesModel {
    /**
     * The id of the account the receivables of invoices are posted on.
     */
    @Property.string({
        displayName: () => getLabels().receivablesAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('receivablesAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('receivablesAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.receivablesAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    receivablesAccountId?: string | null;

    /**
     * The id of the account the payables of expenses are posted on.
     */
    @Property.string({
        displayName: () => getLabels().payablesAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('payablesAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('payablesAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.payablesAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    payablesAccountId?: string | null;

    /**
     * The revenue account of each VAT category and rate of the items of an invoice, and of each kind of what is sold without
     * VAT.
     */
    @Property.array({
        displayName: () => getLabels().revenueAccounts,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('revenueAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('revenueAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleRevenue,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().revenueAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    revenueAccounts!: PostingRuleRevenue[];

    /**
     * The purchase account of each VAT category and rate of the items of a self-billed invoice.
     */
    @Property.array({
        displayName: () => getLabels().purchaseAccounts,
        description: () => getLabels().purchaseAccountsHint,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('purchaseAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('purchaseAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleVatCategory,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().purchaseAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    purchaseAccounts?: PostingRuleVatCategory[] | null;

    /**
     * The account of the output tax of each VAT rate.
     */
    @Property.array({
        displayName: () => getLabels().outputTaxAccounts,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('outputTaxAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('outputTaxAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleTax,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().outputTaxAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    outputTaxAccounts!: PostingRuleTax[];

    /**
     * The account of the input tax of each VAT rate.
     */
    @Property.array({
        displayName: () => getLabels().inputTaxAccounts,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('inputTaxAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('inputTaxAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleTax,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().inputTaxAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    inputTaxAccounts!: PostingRuleTax[];

    /**
     * The account of the output tax of each VAT rate that isn't owed yet, like while it waits for a payment.
     */
    @Property.array({
        displayName: () => getLabels().outputTaxNotDueAccounts,
        description: () => getLabels().outputTaxNotDueAccountsHint,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('outputTaxNotDueAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('outputTaxNotDueAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleTax,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().outputTaxNotDueAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    outputTaxNotDueAccounts?: PostingRuleTax[] | null;

    /**
     * The account of the input tax of each VAT rate that isn't deducted yet, like while the work isn't done.
     */
    @Property.array({
        displayName: () => getLabels().inputTaxNotDueAccounts,
        description: () => getLabels().inputTaxNotDueAccountsHint,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('inputTaxNotDueAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('inputTaxNotDueAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleTax,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().inputTaxNotDueAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    inputTaxNotDueAccounts?: PostingRuleTax[] | null;

    /**
     * The ids of the accounts VAT is settled with the tax office on, like the one of the prepayments.
     */
    @Property.array({
        displayName: () => getLabels().vatSettlementAccounts,
        description: () => getLabels().vatSettlementAccountsHint,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('vatSettlementAccountIds'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('vatSettlementAccountIds'),
        items: {
            type: 'string',
            restrictToOptions: true,
            searchable: true,
            // the open accounts, and those of the rules, also when they were closed since
            loadOptions: async rules => (await inject(BookkeepingService).resolveAccounts())
                .filter(account => account.closedAt == undefined || rules.vatSettlementAccountIds?.includes(account.id))
                .map(account => ({ label: BookkeepingAccountUtilities.getLabel(account), value: account.id }))
        },
        defaultWidths: [12, 12, 12],
        position: POSTING_RULES_POSITION
    })
    vatSettlementAccountIds?: string[] | null;

    /**
     * The account of the payment differences of each VAT rate.
     */
    @Property.array({
        displayName: () => getLabels().paymentDifferenceAccounts,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('paymentDifferenceAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('paymentDifferenceAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleTax,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().paymentDifferenceAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    paymentDifferenceAccounts!: PostingRuleTax[];

    /**
     * The account of the bad debts of each VAT rate, which an invoice written off is posted on.
     */
    @Property.array({
        displayName: () => getLabels().badDebtAccounts,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('badDebtAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('badDebtAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleTax,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().badDebtAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    badDebtAccounts?: PostingRuleTax[] | null;

    /**
     * The id of the account what is paid of an invoice written off is posted on.
     */
    @Property.string({
        displayName: () => getLabels().badDebtRecoveryAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('badDebtRecoveryAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('badDebtRecoveryAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.badDebtRecoveryAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    badDebtRecoveryAccountId?: string | null;

    /**
     * The id of the account of what paying something in another currency costs more than it was recorded at.
     */
    @Property.string({
        displayName: () => getLabels().exchangeLossAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('exchangeLossAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('exchangeLossAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.exchangeLossAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    exchangeLossAccountId?: string | null;

    /**
     * The id of the account of what paying something in another currency costs less than it was recorded at.
     */
    @Property.string({
        displayName: () => getLabels().exchangeGainAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('exchangeGainAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('exchangeGainAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.exchangeGainAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    exchangeGainAccountId?: string | null;

    /**
     * The id of the account the depreciation of the fixed assets is posted on.
     */
    @Property.string({
        displayName: () => getLabels().depreciationAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('depreciationAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('depreciationAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.depreciationAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    depreciationAccountId?: string | null;

    /**
     * The id of the account the book value of a fixed asset disposed of is posted on.
     */
    @Property.string({
        displayName: () => getLabels().fixedAssetDisposalAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('fixedAssetDisposalAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('fixedAssetDisposalAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.fixedAssetDisposalAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    fixedAssetDisposalAccountId?: string | null;

    /**
     * The id of the account the write-downs of the fixed assets are posted on.
     */
    @Property.string({
        displayName: () => getLabels().fixedAssetWriteDownAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('fixedAssetWriteDownAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('fixedAssetWriteDownAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.fixedAssetWriteDownAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    fixedAssetWriteDownAccountId?: string | null;

    /**
     * The id of the account the write-ups of the fixed assets are posted on.
     */
    @Property.string({
        displayName: () => getLabels().fixedAssetWriteUpAccount,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('fixedAssetWriteUpAccountId'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('fixedAssetWriteUpAccountId'),
        loadOptions: async rules => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rules.fixedAssetWriteUpAccountId ?? undefined
        ),
        position: POSTING_RULES_POSITION
    })
    fixedAssetWriteUpAccountId?: string | null;

    /**
     * The accounts of the fixed assets of some asset accounts, like those of buildings or of vehicles, in place of the ones
     * of every fixed asset.
     */
    @Property.array({
        displayName: () => getLabels().fixedAssetAccounts,
        description: () => getLabels().fixedAssetAccountsHint,
        required: () => inject(FiscalYearFormService).resolveRuleRequired('fixedAssetAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('fixedAssetAccounts'),
        items: {
            type: 'object',
            cls: () => PostingRuleFixedAssetAccounts,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().fixedAssetAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    fixedAssetAccounts?: PostingRuleFixedAssetAccounts[] | null;

    /**
     * The account of the books of each bank account, one rule per bank account at most. Without any bank account, its
     * info button says so.
     */
    @Property.array({
        displayName: () => getLabels().bankAccounts,
        description: () => inject(FiscalYearFormService).hasNoBankAccounts() ? getLabels().noBankAccounts : '',
        required: () => inject(FiscalYearFormService).resolveRuleRequired('bankAccounts'),
        display: () => inject(FiscalYearFormService).resolveRuleShown('bankAccounts'),
        maxItems: () => inject(FiscalYearFormService).bankAccountOptions().length,
        items: {
            type: 'object',
            cls: () => PostingRuleBankAccount,
            displayStyle: 'rows',
            addLabel: () => getLabels().addRuleTo(getLabels().bankAccounts)
        },
        position: POSTING_RULES_POSITION
    })
    bankAccounts!: PostingRuleBankAccount[];

    /**
     * The ids of the accounts the conformances ask for, by the name of the conformance.
     */
    conformanceAccounts?: BookkeepingConformanceAccountsModel | null;
}

/**
 * Gets the texts of the fiscal years of the app, as the properties of a form run in its injection context.
 * @returns The texts of the fiscal years.
 */
function getLabels(): BookkeepingFiscalYearsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.fiscalYears;
}