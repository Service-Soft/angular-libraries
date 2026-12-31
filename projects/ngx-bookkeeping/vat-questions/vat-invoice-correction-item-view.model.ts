/**
 * An item of the invoice in place of one that states its VAT wrongly, as its dialog shows it.
 */
export type VatInvoiceCorrectionItemView = {
    /**
     * What the item is called.
     */
    name: string,
    /**
     * How much of it is billed at which price, formatted.
     */
    description: string,
    /**
     * The key of its VAT among the options.
     */
    vat: string,
    /**
     * Its VAT, formatted, for an invoice that may state no other.
     */
    vatLabel: string,
    /**
     * Why it has no VAT, undefined for one that needs no reason.
     */
    reason: string | undefined
};
