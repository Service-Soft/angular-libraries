/**
 * The amounts of the books: the api writes each as a decimal string in the currency of the books, like '1190' or
 * '-350.5', and the views write them in the language of the app with that currency. Nothing here adds up balances,
 * which the api answers; only an entry being typed adds up its lines, in minor units.
 */
export abstract class BookkeepingAmountUtilities {
    /**
     * Resolves how amounts of a currency are written in a language.
     * @param currency - The currency of the books, as an ISO 4217 code like 'EUR'.
     * @param locale - The language, like the LOCALE_ID of the app.
     * @returns The format, with the minor units of the currency, like 2 decimals for EUR.
     */
    static resolveFormat(currency: string, locale: string): Intl.NumberFormat {
        return new Intl.NumberFormat(locale, { style: 'currency', currency });
    }

    /**
     * Formats an amount of the api.
     * @param amount - The decimal string, like '1190' or '-350.5'.
     * @param format - The format of the currency, from resolveFormat.
     * @returns The amount as it shows, like '€1,190.00'.
     */
    static format(amount: string, format: Intl.NumberFormat): string {
        // a number keeps 15 significant digits, which is every amount of a small company's books to the cent. format
        // takes a decimal string as well in current browsers, but the types of the targeted lib don't declare it yet.
        return format.format(Number(amount));
    }

    /**
     * Resolves the decimals of the minor unit of the currency of a format.
     * @param format - The format of the currency, from resolveFormat.
     * @returns The decimals, like 2 for EUR and 0 for JPY.
     */
    static resolveFractionDigits(format: Intl.NumberFormat): number {
        // Intl knows the minor units from ISO 4217, so they aren't kept in a table of our own.
        return format.resolvedOptions().maximumFractionDigits ?? 2;
    }

    /**
     * Resolves the decimals of the minor unit of a currency, in any language.
     * @param currency - The code of the currency, like 'EUR', undefined while it isn't known.
     * @returns The decimals, like 2 for EUR and 0 for JPY, and 2 without a currency.
     */
    static resolveCurrencyFractionDigits(currency: string | undefined): number {
        // the decimals of a currency are the same in every language, so any locale tells them, and a function of an
        // entity, like the step of an amount, has no injection context to ask the one of the app.
        return currency == undefined ? 2 : this.resolveFractionDigits(this.resolveFormat(currency, 'en'));
    }

    /**
     * Resolves the minor unit of a currency, the smallest amount and the step of an amount typed into an input.
     * @param currency - The code of the currency, like 'EUR', undefined while it isn't known.
     * @returns The minor unit, like 0.01 for EUR, and 0.01 without a currency.
     */
    static resolveMinorUnit(currency: string | undefined): number {
        return 1 / (10 ** this.resolveCurrencyFractionDigits(currency));
    }

    /**
     * Resolves an amount typed into an input in minor units, which add up without the rounding errors of decimals.
     * @param amount - The amount, like 12.3.
     * @param fractionDigits - The decimals of the currency.
     * @returns The amount in minor units, like 1230.
     */
    static resolveMinorUnits(amount: number, fractionDigits: number): number {
        return Math.round(amount * (10 ** fractionDigits));
    }

    /**
     * Resolves the decimal string of an amount in minor units, as the api takes it.
     * @param minorUnits - The amount in minor units, like 1230.
     * @param fractionDigits - The decimals of the currency.
     * @returns The decimal string, like '12.30'.
     */
    static resolveDecimal(minorUnits: number, fractionDigits: number): string {
        return (minorUnits / (10 ** fractionDigits)).toFixed(fractionDigits);
    }

    /**
     * Resolves the sum of amounts of the api, without the rounding errors of decimals.
     * @param amounts - The decimal strings, like '3000.00' and '-600.00'.
     * @param fractionDigits - The decimals of the currency.
     * @returns The decimal string of their sum, like '2400.00', '0' in the decimals of the currency for none.
     */
    static resolveSum(amounts: string[], fractionDigits: number): string {
        const minorUnits: number = amounts.reduce((sum, amount) => sum + this.resolveMinorUnits(Number(amount), fractionDigits), 0);
        return this.resolveDecimal(minorUnits, fractionDigits);
    }

    /**
     * Whether an amount of the api is below zero, like a balance on the credit side.
     * @param amount - The decimal string.
     * @returns True for a negative amount.
     */
    static isNegative(amount: string): boolean {
        return amount.trim().startsWith('-');
    }

    /**
     * Whether an amount of the api is zero, like '0' or '0.00'.
     * @param amount - The decimal string.
     * @returns True for zero.
     */
    static isZero(amount: string): boolean {
        return Number(amount) === 0;
    }

    /**
     * Gets an amount of the api without its sign.
     * @param amount - The decimal string, like '-350.5'.
     * @returns The amount without a minus, like '350.5'.
     */
    static getAbsolute(amount: string): string {
        const trimmed: string = amount.trim();
        return trimmed.startsWith('-') ? trimmed.slice(1) : trimmed;
    }
}