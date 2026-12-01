/**
 * The texts of the trial balance, to translate them.
 */
export type BookkeepingTrialBalanceLabels = {
    /**
     * The input of the last day whose entries count.
     */
    until: string,
    /**
     * The hint below the last day.
     */
    untilHint: string,
    /**
     * What screen readers call the table, with the fiscal year and the last day as they show.
     */
    table: (fiscalYear: string, until: string) => string,
    /**
     * The header of the number of an account.
     */
    number: string,
    /**
     * The header of the balances on the debit side.
     */
    debitBalance: string,
    /**
     * The header of the balances on the credit side.
     */
    creditBalance: string,
    /**
     * What the trial balance says when nothing was booked in the fiscal year.
     */
    noRows: string
};
