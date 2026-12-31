import { BookkeepingAmountUtilities } from '@service-soft/ngx-bookkeeping/api';
import { ExpenseTaxTotalModel } from 'zibri-contract';

import { type ExpenseTaxTotal } from './expense-tax-total.model';

/**
 * How many minor units, like cents, the VAT a document states may always be off, for a supplier that rounds each of its
 * lines.
 */
const LEAST_TAX_TOLERANCE: number = 5;

/**
 * How many minor units it may be off at most, however much the document bills.
 */
const HIGHEST_TAX_TOLERANCE: number = 100;

/**
 * The share of the VAT it may be off between the two.
 */
const TAX_TOLERANCE_SHARE: number = 0.01;

/**
 * Works out the VAT and the totals of an Expense for each VAT rate, in the minor units of its currency.
 */
export abstract class ExpenseTaxTotalUtilities {
    /**
     * Calculates the VAT of an amount before tax, rounded like on an invoice.
     * @param net - The amount before tax, in minor units.
     * @param rate - The VAT rate in percent.
     * @returns The VAT, in minor units.
     */
    static calculateTax(net: number, rate: number): number {
        return this.divide(net * this.resolveBasisPoints(rate), 10_000);
    }

    /**
     * Calculates the amount before tax of one with VAT.
     * @param gross - The amount with VAT, in minor units.
     * @param rate - The VAT rate in percent.
     * @returns The amount before tax, in minor units.
     */
    static calculateNet(gross: number, rate: number): number {
        return this.divide(gross * 10_000, 10_000 + this.resolveBasisPoints(rate));
    }

    /**
     * Resolves the VAT of a rate: the one the document states, else the one worked out of the items.
     * @param total - The amounts of the rate.
     * @param fractionDigits - The decimals of the currency.
     * @returns The VAT.
     */
    static resolveTax(total: Partial<ExpenseTaxTotal>, fractionDigits: number): number {
        const { rate, net, tax, calculatedTax } = total;
        return tax ?? calculatedTax ?? this.calculateTax(
            BookkeepingAmountUtilities.resolveMinorUnits(net ?? 0, fractionDigits),
            rate ?? 0
        ) / (10 ** fractionDigits);
    }

    /**
     * Resolves the total with VAT of the amounts of each rate, in minor units, which add up exactly, unlike the decimals
     * of the inputs.
     * @param totals - The amounts of each rate.
     * @param fractionDigits - The decimals of the currency.
     * @returns The total in minor units, like 11900 for €119.00.
     */
    static resolveTotal(totals: Partial<ExpenseTaxTotal>[], fractionDigits: number): number {
        return totals.reduce((sum, total) => sum
            + BookkeepingAmountUtilities.resolveMinorUnits(total.net ?? 0, fractionDigits)
            + BookkeepingAmountUtilities.resolveMinorUnits(this.resolveTax(total, fractionDigits), fractionDigits), 0);
    }

    /**
     * Whether the VAT of a rate is more than what the rounding of a supplier explains off the one of its amount before tax,
     * which the api refuses.
     * @param total - The amounts of the rate.
     * @param fractionDigits - The decimals of the currency.
     * @returns Whether it is.
     */
    static isTaxOff(total: ExpenseTaxTotal, fractionDigits: number): boolean {
        const expected: number = this.calculateTax(BookkeepingAmountUtilities.resolveMinorUnits(total.net, fractionDigits), total.rate);
        const stated: number = BookkeepingAmountUtilities.resolveMinorUnits(this.resolveTax(total, fractionDigits), fractionDigits);
        const tolerance: number = total.rate === 0
            ? 0
            : Math.min(Math.max(Math.abs(expected) * TAX_TOLERANCE_SHARE, LEAST_TAX_TOLERANCE), HIGHEST_TAX_TOLERANCE);
        return Math.abs(stated - expected) > tolerance;
    }

    /**
     * Resolves the amounts of a rate as the api takes them, decimal strings.
     * @param total - The amounts of the rate.
     * @param fractionDigits - The decimals of the currency.
     * @returns The amounts of the rate for the api.
     */
    static toModel(total: ExpenseTaxTotal, fractionDigits: number): ExpenseTaxTotalModel {
        const toDecimal: (amount: number) => string = amount => BookkeepingAmountUtilities.resolveDecimal(
            BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits),
            fractionDigits
        );
        return { rate: total.rate, net: toDecimal(total.net), tax: toDecimal(this.resolveTax(total, fractionDigits)) };
    }

    // whole numbers, as 0.1 % of a cent off would round the other way
    private static resolveBasisPoints(rate: number): number {
        return Math.round(rate * 100);
    }

    // half a cent goes away from 0, also below it. Adding 0 makes one of a -0, which would show with its sign
    private static divide(dividend: number, divisor: number): number {
        return Math.sign(dividend) * Math.round(Math.abs(dividend) / divisor) + 0;
    }
}