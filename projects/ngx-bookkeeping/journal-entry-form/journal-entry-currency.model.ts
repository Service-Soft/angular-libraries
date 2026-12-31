/**
 * The currency the amounts of an entry are in, and the decimals of its minor unit.
 */
export type JournalEntryCurrency = {
    /**
     * Writes amounts in the language of the app with the currency.
     */
    format: Intl.NumberFormat,
    /**
     * The decimals of the minor unit, like 2 for EUR.
     */
    fractionDigits: number
};