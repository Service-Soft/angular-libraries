import { BookkeepingAmountUtilities } from '@service-soft/ngx-bookkeeping/api';

import { JournalEntryCurrency } from './journal-entry-currency.model';
import { JournalEntryLine } from './journal-entry-line.model';
import { JournalEntrySums } from './journal-entry-sums.model';

/**
 * Adds up and writes the amounts of a JournalEntry.
 */
export abstract class JournalEntryUtilities {
    /**
     * Resolves the currency of an entry.
     * @param currency - The code of the currency, like 'EUR', undefined while it isn't known.
     * @param locale - The language of the app.
     * @returns How amounts are written in it, and the decimals of its minor unit, or undefined without a currency.
     */
    static resolveCurrency(currency: string | undefined, locale: string): JournalEntryCurrency | undefined {
        if (currency == undefined) {
            return undefined;
        }
        const format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(currency, locale);
        return { format, fractionDigits: BookkeepingAmountUtilities.resolveFractionDigits(format) };
    }

    /**
     * Resolves the sums of the debits and the credits of lines, in minor units, which add up exactly, unlike the
     * decimals of the inputs.
     * @param lines - The lines.
     * @param fractionDigits - The decimals of the minor unit of the currency.
     * @returns The sums.
     */
    static resolveSums(lines: JournalEntryLine[], fractionDigits: number): JournalEntrySums {
        return lines.reduce<JournalEntrySums>((sums, line) => ({
            debit: sums.debit + BookkeepingAmountUtilities.resolveMinorUnits(line.debit ?? 0, fractionDigits),
            credit: sums.credit + BookkeepingAmountUtilities.resolveMinorUnits(line.credit ?? 0, fractionDigits)
        }), { debit: 0, credit: 0 });
    }

    /**
     * Formats an amount in minor units in the currency.
     * @param minorUnits - The amount, like 1230 for €12.30.
     * @param currency - The currency.
     * @returns The amount, like '€12.30'.
     */
    static formatMinorUnits(minorUnits: number, currency: JournalEntryCurrency): string {
        const decimal: string = BookkeepingAmountUtilities.resolveDecimal(minorUnits, currency.fractionDigits);
        return BookkeepingAmountUtilities.format(decimal, currency.format);
    }
}