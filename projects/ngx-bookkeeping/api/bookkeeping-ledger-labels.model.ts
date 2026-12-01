/**
 * The texts of the ledger of an account, to translate them.
 */
export type BookkeepingLedgerLabels = {
    /**
     * What the ledger says while no account is chosen.
     */
    chooseAccount: string,
    /**
     * What screen readers call the table of the ledger, with the account as it shows.
     */
    table: (account: string) => string,
    /**
     * The row of the balance before the period.
     */
    openingBalance: string,
    /**
     * The balance after the period.
     */
    closingBalance: string,
    /**
     * What the ledger says when nothing was booked on the account in the period.
     */
    noLines: string
};
