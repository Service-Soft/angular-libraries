/**
 * The texts of the form that posts an entry, to translate them.
 */
export type BookkeepingEntryFormLabels = {
    /**
     * The heading of the form in a dialog, and the button of the journal that opens it.
     */
    title: string,
    /**
     * The hint below the number of the document.
     */
    documentReferenceHint: string,
    /**
     * The hint below the text.
     */
    textHint: string,
    /**
     * The heading of the lines.
     */
    lines: string,
    /**
     * The button that adds a line.
     */
    addLine: string,
    /**
     * The sum of the debits of the lines.
     */
    totalDebit: string,
    /**
     * The sum of the credits of the lines.
     */
    totalCredit: string,
    /**
     * The difference of both sums.
     */
    difference: string,
    /**
     * The error of an entry whose debits and credits differ, with the difference formatted.
     */
    unbalanced: (difference: string) => string,
    /**
     * The error of a line without an amount.
     */
    amountMissing: string,
    /**
     * The error of a line with a debit and a credit.
     */
    amountTwice: string,
    /**
     * The button that posts the entry.
     */
    post: string,
    /**
     * What the form says once it posted an entry.
     */
    posted: (sequence: number) => string
};