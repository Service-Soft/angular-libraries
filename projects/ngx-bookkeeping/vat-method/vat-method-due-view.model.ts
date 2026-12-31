/**
 * A change of the VAT method the law asks for, as the VAT method shows it.
 */
export type VatMethodDueView = {
    /**
     * What it is, like 'VAT by invoices from 01/01/2027 on'.
     */
    heading: string,
    /**
     * Why the company needs to make it, in the words of the api.
     */
    reason: string
};
