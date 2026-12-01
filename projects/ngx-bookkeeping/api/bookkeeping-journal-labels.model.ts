/**
 * The texts of the journal, to translate them.
 */
export type BookkeepingJournalLabels = {
    /**
     * The option of the account filter that shows the entries of every account.
     */
    allAccounts: string,
    /**
     * What the journal says when no entry matches the filters.
     */
    noEntries: string,
    /**
     * What screen readers call the pagination of the journal.
     */
    pages: string,
    /**
     * What screen readers call the table of the lines of an entry.
     */
    lines: (sequence: number) => string,
    /**
     * The sum of the debits of every entry that matches the filters, only of its lines on the account of the filter.
     */
    totalDebit: string,
    /**
     * The sum of the credits of every entry that matches the filters, only of its lines on the account of the filter.
     */
    totalCredit: string,
    /**
     * The button that reverses an entry.
     */
    reverse: string,
    /**
     * What screen readers call the button that reverses an entry.
     */
    reverseEntry: (sequence: number) => string,
    /**
     * The badge of a reversal whose entry is on the same page of the journal.
     */
    reversalOf: (sequence: number) => string,
    /**
     * The badge of a reversal whose entry is not on the same page.
     */
    reversal: string,
    /**
     * The badge of an entry that was reversed, whose reversal is on the same page.
     */
    reversedBy: (sequence: number) => string,
    /**
     * The badge of an entry that was reversed, whose reversal is not on the same page.
     */
    reversedEntry: string,
    /**
     * What the journal says once it reversed an entry.
     */
    reversed: (sequence: number, reversal: number) => string,
    /**
     * The heading of the dialog that reverses an entry.
     */
    reversalTitle: (sequence: number) => string,
    /**
     * What the dialog says about reversing.
     */
    reversalText: string,
    /**
     * The input of the day the reversal is booked on.
     */
    reversalPostingDate: string,
    /**
     * The hint below the day of the reversal.
     */
    reversalPostingDateHint: string,
    /**
     * The input of why the entry is reversed, the text of the reversal.
     */
    reversalReason: string,
    /**
     * The hint below the reason.
     */
    reversalReasonHint: string,
    /**
     * The button of the dialog that reverses the entry.
     */
    confirmReversal: string
};
