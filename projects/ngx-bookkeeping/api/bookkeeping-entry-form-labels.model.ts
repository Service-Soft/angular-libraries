/**
 * The texts of the form that posts an entry, to translate them.
 */
export type BookkeepingEntryFormLabels = {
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
     * What screen readers call the group of the inputs of a line, counted from 1.
     */
    line: (index: number) => string,
    /**
     * The button that adds a line.
     */
    addLine: string,
    /**
     * The button that removes a line.
     */
    removeLine: string,
    /**
     * What screen readers call the button that removes a line, counted from 1.
     */
    removeLineOf: (index: number) => string,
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
