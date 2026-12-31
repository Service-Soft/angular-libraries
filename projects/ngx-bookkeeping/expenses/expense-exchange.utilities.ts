import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingPerformanceUtilities } from '@service-soft/ngx-bookkeeping/api';

import { ExpenseItemUtilities } from './expense-item.utilities';
import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { type Expense } from './expense.entity';

/**
 * Works out what an Expense in another currency than the books is converted at.
 */
export abstract class ExpenseExchangeUtilities {
    /**
     * Whether the expense is in another currency than the books.
     * @param expense - The values of the form.
     * @returns Whether it is, false while either isn't known.
     */
    static isConverted({ currency, booksCurrency }: Partial<Expense>): boolean {
        return currency != undefined && booksCurrency != undefined && currency !== booksCurrency;
    }

    /**
     * Resolves what changes with the currency: the amounts are rounded to its decimals, and a rate entered for the one before is
     * none for it.
     * @param expense - The values of the form.
     * @returns The values that change.
     */
    static resolveCurrencyChange(expense: Partial<Expense>): Partial<Expense> {
        return { ...ExpenseItemUtilities.resolveChange(expense), exchangeRate: undefined };
    }

    /**
     * Resolves the day whose rate the api converts the expense at: the last one of what it is for, or the one of the document where
     * that is earlier.
     * @param expense - The values of the form.
     * @returns The day at midnight UTC, or undefined while the day of the document isn't known.
     */
    static resolveDay(expense: Partial<Expense>): Date | undefined {
        if (expense.documentDate == undefined) {
            return undefined;
        }
        const documentDay: Date = BookkeepingDayUtilities.resolveDay(expense.documentDate);
        const { performanceEnd } = BookkeepingPerformanceUtilities.resolveDays(expense);
        return performanceEnd != undefined && performanceEnd < documentDay ? performanceEnd : documentDay;
    }

    /**
     * Resolves what the total with VAT is in the currency of the books at a rate. The api may convert the VAT at another one, so it is
     * only about right.
     * @param expense - The values of the form.
     * @param rate - How much of the currency of the expense one unit of the currency of the books is.
     * @returns The total.
     */
    static resolveTotal({ totals = [], currency }: Partial<Expense>, rate: number): number {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(currency);
        return ExpenseTaxTotalUtilities.resolveTotal(totals, fractionDigits) / (10 ** fractionDigits) / rate;
    }
}
