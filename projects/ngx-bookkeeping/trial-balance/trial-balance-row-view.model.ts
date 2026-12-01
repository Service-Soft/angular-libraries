/**
 * A row of the trial balance as it shows: an account with its sums and its balance in the column of its side.
 */
export type TrialBalanceRowView = {
    /**
     * The id of the account.
     */
    key: string,
    /**
     * The number of the account.
     */
    number: string,
    /**
     * The name of the account.
     */
    name: string,
    /**
     * The sum of its debits, formatted.
     */
    debit: string,
    /**
     * The sum of its credits, formatted.
     */
    credit: string,
    /**
     * Its balance while it is on the debit side, formatted, or an empty string.
     */
    debitBalance: string,
    /**
     * Its balance while it is on the credit side, formatted without a sign, or an empty string.
     */
    creditBalance: string
};
