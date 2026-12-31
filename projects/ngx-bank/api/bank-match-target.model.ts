/**
 * The target of a match as it is now: what it is called, and where its document is.
 */
export type BankMatchTarget = {
    /**
     * What it is called, as findTargets calls it, like the number of an invoice and its customer.
     */
    name: string,
    /**
     * The url of its document, which resolveTargetFile of the BankService downloads: the pdf of an invoice, or the
     * receipt of an expense. Undefined for an expense without a receipt and for an account of the books.
     */
    fileUrl: string | undefined,
    /**
     * The currency of an expense, which can be another than that of the transaction. Undefined for any other target.
     */
    currency?: string
};