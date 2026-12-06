/**
 * The texts of the transactions, to translate them.
 */
export type BankTransactionsLabels = {
    /**
     * What screen readers call the table of the transactions.
     */
    transactions: string,
    /**
     * The hint below the period.
     */
    periodHint: string,
    /**
     * The filter of what of a transaction is matched, and the header of its column.
     */
    status: string,
    /**
     * The option of the status filter that shows every transaction.
     */
    allStatuses: string,
    /**
     * A transaction nothing of which is matched.
     */
    open: string,
    /**
     * A transaction a part of which is matched.
     */
    partlyMatched: string,
    /**
     * A transaction that is matched in full.
     */
    matched: string,
    /**
     * The filter of whether a match of a transaction awaits an approval.
     */
    approval: string,
    /**
     * The option of the approval filter that shows every transaction.
     */
    allApprovals: string,
    /**
     * The option of the approval filter that shows the transactions a match of which awaits an approval.
     */
    awaitingApproval: string,
    /**
     * The option of the approval filter that shows the transactions without a match that awaits an approval.
     */
    notAwaitingApproval: string,
    /**
     * The heading of a transaction opened from the table.
     */
    transactionTitle: (day: string) => string,
    /**
     * The heading of the matches of a transaction.
     */
    matches: string,
    /**
     * What a transaction says without a match.
     */
    noMatches: string,
    /**
     * The part of a payment of an invoice a match accepts as paid without being paid.
     */
    difference: string,
    /**
     * Who confirmed a match, and when.
     */
    confirmedBy: (name: string, day: string) => string,
    /**
     * The badge of a match that reverses another.
     */
    reversal: string,
    /**
     * The badge of a match that was reversed.
     */
    reversed: string,
    /**
     * The button that reverses a match.
     */
    reverse: string,
    /**
     * What screen readers call the button that reverses a match.
     */
    reverseMatch: (target: string) => string,
    /**
     * What the view says once it reversed a match.
     */
    matchReversed: (target: string) => string
};