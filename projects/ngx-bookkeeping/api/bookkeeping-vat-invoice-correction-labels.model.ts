/**
 * The texts of the dialog that corrects an invoice which states its VAT wrongly.
 */
export type BookkeepingVatInvoiceCorrectionLabels = {
    /**
     * The button that opens the dialog, and its heading.
     */
    correct: string,
    /**
     * What happens to the invoice and to what is paid of it.
     */
    text: string,
    /**
     * The label of the VAT of an item, which gets its name.
     */
    vatOf: (item: string) => string,
    /**
     * A VAT rate, which it gets like '19%'.
     */
    rate: (rate: string) => string,
    /**
     * How much of an item is billed at which price, like '10 hours at €80.00'.
     */
    quantityAt: (quantity: string, price: string) => string,
    /**
     * The label of why an item has no VAT, which gets its name.
     */
    reasonOf: (item: string) => string,
    /**
     * What the reason is for.
     */
    reasonHint: string,
    /**
     * The label of what the customer pays.
     */
    total: string,
    /**
     * That the customer pays the same.
     */
    sameTotal: string,
    /**
     * What the same total means for an invoice that gets VAT.
     */
    sameTotalWithVatHint: string,
    /**
     * What the same total means for an invoice that loses its VAT.
     */
    sameTotalWithoutVatHint: string,
    /**
     * That the customer pays the VAT in addition.
     */
    vatOnTop: string,
    /**
     * When the VAT may be added.
     */
    vatOnTopHint: string,
    /**
     * That the customer pays the VAT less.
     */
    vatLess: string,
    /**
     * When the VAT is taken off.
     */
    vatLessHint: string,
    /**
     * The label of the paragraphs before the items.
     */
    textBeforeItems: string,
    /**
     * The label of the paragraphs after the items.
     */
    textAfterItems: string,
    /**
     * The heading of the totals of the new invoice.
     */
    preview: string,
    /**
     * That the form doesn't say enough for the totals yet.
     */
    previewMissing: string,
    /**
     * That what the new invoice states couldn't be loaded.
     */
    previewFailed: string,
    /**
     * The total of the invoice that is corrected.
     */
    previousTotal: string,
    /**
     * The total of the new invoice.
     */
    newTotal: string,
    /**
     * The VAT in the total of the new invoice.
     */
    tax: string,
    /**
     * What the customer paid already.
     */
    paid: string,
    /**
     * What the customer still has to pay.
     */
    open: string,
    /**
     * What the customer paid too much.
     */
    overpaid: string,
    /**
     * The button that issues the new invoice.
     */
    issue: string,
    /**
     * That the new invoice was issued, which gets its number.
     */
    issued: (number: string) => string
};
