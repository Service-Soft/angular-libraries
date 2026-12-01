/**
 * A balance of the ledger as it shows: its amount without a sign, and the side it is on.
 */
export type LedgerBalanceView = {
    /**
     * The amount without a sign, formatted.
     */
    amount: string,
    /**
     * What shows after the amount for its side, like 'Dr', or an empty string for a balance of zero.
     */
    side: string,
    /**
     * What screen readers read for its side, like 'Debit', or an empty string for a balance of zero.
     */
    sideLabel: string
};
