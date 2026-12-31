/**
 * A match of a transaction as its details show it.
 */
export type TransactionMatchView = {
    /**
     * The id of the match.
     */
    id: string,
    /**
     * What its type of target is called, like 'Invoice'.
     */
    targetType: string,
    /**
     * What its target is called, like the number of the invoice.
     */
    target: string,
    /**
     * The part of the transaction it matches, formatted, negative for a reversal.
     */
    amount: string,
    /**
     * What it accepts as paid of an invoice without being paid, formatted, or undefined for none.
     */
    difference: string | undefined,
    /**
     * What it pays of an expense in another currency, formatted, or undefined for anything else.
     */
    targetAmount: string | undefined,
    /**
     * Who confirmed it, and when.
     */
    confirmed: string,
    /**
     * The badge of a reversal, or of a match that was reversed, or undefined for neither.
     */
    badge: string | undefined,
    /**
     * Whether it can be reversed: it is no reversal, and was not reversed.
     */
    canReverse: boolean,
    /**
     * What screen readers call the button that reverses it.
     */
    reverseLabel: string,
    /**
     * Whether its target has a document to download, like the pdf of an invoice.
     */
    hasDocument: boolean,
    /**
     * What screen readers call the button that downloads it.
     */
    documentLabel: string
};