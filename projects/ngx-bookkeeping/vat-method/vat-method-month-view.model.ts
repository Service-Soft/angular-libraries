/**
 * The VAT of a month as the preview of a VAT method shows it.
 */
export type VatMethodMonthView = {
    /**
     * The month, like 'Jan 2026', or what the sum of all of them is called.
     */
    month: string,
    /**
     * The VAT owed for what was sold.
     */
    outputTax: string,
    /**
     * The VAT deducted for what was bought.
     */
    inputTax: string,
    /**
     * The VAT owed less the VAT deducted.
     */
    payable: string
};