/**
 * The amounts of the bank: the api writes each as a decimal string in the currency of its account, like '1190' or
 * '-9.9', and the views write them in the language of the app with that currency. Amounts that are added up, like what
 * of a transaction its matches leave open, are added in minor units, which have no rounding errors.
 */
export abstract class BankAmountUtilities {
    /**
     * Resolves how amounts of a currency are written in a language.
     * @param currency - The currency, as an ISO 4217 code like 'EUR'.
     * @param locale - The language, like the LOCALE_ID of the app.
     * @returns The format, with the minor units of the currency, like 2 decimals for EUR.
     */
    static resolveFormat(currency: string, locale: string): Intl.NumberFormat {
        return new Intl.NumberFormat(locale, { style: 'currency', currency });
    }

    /**
     * Formats an amount of the api.
     * @param amount - The decimal string, like '1190' or '-9.9'.
     * @param format - The format of the currency, from resolveFormat.
     * @returns The amount as it shows, like '€1,190.00'.
     */
    static format(amount: string, format: Intl.NumberFormat): string {
        // a number keeps 15 significant digits, which is every amount of a bank account of a small company to the cent.
        return format.format(Number(amount));
    }

    /**
     * Resolves the decimals of the minor unit of a currency.
     * @param currency - The currency, as an ISO 4217 code like 'EUR'.
     * @returns The decimals, like 2 for EUR and 0 for JPY.
     */
    static resolveFractionDigits(currency: string): number {
        // Intl knows the minor units from ISO 4217, so they aren't kept in a table of our own.
        return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
    }

    /**
     * Resolves an amount in minor units, which add up without the rounding errors of decimals.
     * @param amount - The amount, a decimal string of the api like '12.3', or a number typed into an input.
     * @param fractionDigits - The decimals of the currency.
     * @returns The amount in minor units, like 1230.
     */
    static resolveMinorUnits(amount: string | number, fractionDigits: number): number {
        return Math.round(Number(amount) * (10 ** fractionDigits));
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
     * Gets an amount of the api without its sign.
     * @param amount - The decimal string, like '-9.9'.
     * @returns The amount without a minus, like '9.9'.
     */
    static getAbsolute(amount: string): string {
        const trimmed: string = amount.trim();
        return trimmed.startsWith('-') ? trimmed.slice(1) : trimmed;
    }

    /**
     * Gets what of a transaction is open with the sign of the transaction, so it shows like its amount: negative for
     * money paid. The api, and resolveOpenAmount of BankMatchUtilities, answer it without a sign.
     * @param open - What is open, without a sign, like '850'.
     * @param amount - The amount of the transaction, like '-850'.
     * @returns What is open with the sign of the amount, like '-850', and nothing open as it is.
     */
    static getSigned(open: string, amount: string): string {
        const absolute: string = this.getAbsolute(open);
        return amount.trim().startsWith('-') && Number(absolute) !== 0 ? `-${absolute}` : absolute;
    }
}
