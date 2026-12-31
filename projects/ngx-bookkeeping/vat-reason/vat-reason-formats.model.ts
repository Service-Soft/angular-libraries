/**
 * Formats the texts of an answer why a document states no VAT with a rate the company owes, in the language of the app.
 */
export type VatReasonFormats = {
    /**
     * Formats the name of the answer with the rate, like 'A service, you owe 19%'.
     */
    formatOwed: (kind: string, rate: number) => string,
    /**
     * Formats when a rate applies instead of the usual one, like 'Only what is taxed at 7% instead of 19%.'
     */
    formatOtherRate: (rate: number, usualRate: number) => string
};