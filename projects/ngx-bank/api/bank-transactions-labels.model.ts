/**
 * The texts of the transactions, to translate them.
 */
export type BankTransactionsLabels = {
    /**
     * What screen readers call the table of the transactions.
     */
    transactions: string,
    /**
     * The header of the column of how far the matching of a transaction is, which filters by it.
     */
    status: string,
    /**
     * A transaction nothing of which is matched, and no match of which awaits an approval.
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
     * A transaction with something left to match, a match of which awaits an approval.
     */
    awaitingApproval: string,
    /**
     * The heading of a transaction opened from the table.
     */
    transactionTitle: (day: string) => string,
    /**
     * The button that closes the dialog of a transaction.
     */
    close: string,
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
     * What a match pays of an expense in another currency.
     */
    targetAmount: string,
    /**
     * What the bank says was paid in another currency than that of the account.
     */
    instructedAmount: string,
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
     * The button that downloads the document of the target of a match, like the pdf of an invoice.
     */
    document: string,
    /**
     * What screen readers call the button that downloads the document of the target of a match.
     */
    documentOf: (target: string) => string,
    /**
     * The folded line of a match that was reversed together with its reversal, which cancel each other out.
     */
    reversedMatch: (targetType: string, target: string, amount: string) => string,
    /**
     * What the view says once it reversed a match.
     */
    matchReversed: (target: string) => string
};