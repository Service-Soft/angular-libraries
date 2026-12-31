import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingExpensesLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { type Expense } from './expense.entity';

/**
 * What the items of an Expense add up to for a VAT rate, with the VAT the document states where it is another than the one
 * worked out. The amounts are in steps of the minor unit of the currency of the expense, like 0.01 for EUR.
 */
export class ExpenseTaxTotal {
    /**
     * The VAT rate in percent, like 19.
     */
    @Property.number({ displayName: () => getLabels().rate, readonly: true, defaultWidths: [4, 4, 12] })
    rate!: number;

    /**
     * The amount before tax.
     */
    @Property.number({ displayName: () => getLabels().net, readonly: true, defaultWidths: [4, 4, 12] })
    net!: number;

    /**
     * The VAT the document states, undefined for the one worked out.
     */
    @Property.number({
        displayName: () => getLabels().tax,
        description: () => getLabels().taxHint,
        required: false,
        // nothing is taxed at 0 %
        readonly: total => total.rate === 0,
        step: (_total, expense?: Partial<Expense>) => BookkeepingAmountUtilities.resolveMinorUnit(expense?.currency),
        placeholder: (total, expense?: Partial<Expense>) => resolveTaxPlaceholder(total, expense),
        defaultWidths: [4, 4, 12]
    })
    tax?: number;

    /**
     * The VAT worked out of the items, which the form keeps and doesn't save.
     */
    calculatedTax?: number;
}

/**
 * Resolves the VAT worked out, which an empty one is, as its placeholder, in the language of the app. The form resolves it
 * in its injection context.
 * @param total - The amounts of the rate.
 * @param expense - The values of the expense.
 * @returns The VAT, like '19.00'.
 */
function resolveTaxPlaceholder(total: Partial<ExpenseTaxTotal>, expense: Partial<Expense> | undefined): string {
    const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(expense?.currency);
    const format: Intl.NumberFormat = new Intl.NumberFormat(inject(LOCALE_ID), {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits
    });
    return format.format(ExpenseTaxTotalUtilities.resolveTax({ ...total, tax: undefined }, fractionDigits));
}

/**
 * Gets the texts of the expenses of the app, as a text of the form runs in its injection context.
 * @returns The texts of the expenses.
 */
function getLabels(): BookkeepingExpensesLabels {
    return inject(BOOKKEEPING_CONFIG).labels.expenses;
}