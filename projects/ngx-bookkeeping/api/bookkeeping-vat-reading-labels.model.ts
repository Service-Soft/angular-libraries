/**
 * What the lines of an entry mean for the VAT, a sentence each.
 */
export type BookkeepingVatReadingLabels = {
    /**
     * That something is sold with VAT.
     */
    taxed: (rate: string, net: string, tax: string) => string,
    /**
     * That something is sold at a rate of 0 %.
     */
    zeroRated: (net: string) => string,
    /**
     * That something is sold that is exempt from VAT.
     */
    exempt: (net: string) => string,
    /**
     * That something else is sold without VAT, by what was sold.
     */
    uncharged: (net: string, kind: string) => string,
    /**
     * That something is bought with VAT, which is deducted.
     */
    inputTax: (rate: string, net: string, tax: string) => string,
    /**
     * That the company owes the VAT of something it bought itself.
     */
    owedAsBuyer: (rate: string, net: string, tax: string) => string,
    /**
     * That VAT of no rate is deducted, like import VAT, by what was bought.
     */
    deductedOf: (kind: string, tax: string) => string,
    /**
     * That VAT is paid, refunded or moved between accounts.
     */
    transfer: (tax: string, account: string) => string
};