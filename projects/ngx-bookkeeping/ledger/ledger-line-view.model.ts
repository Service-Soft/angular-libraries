import { LedgerBalanceView } from './ledger-balance-view.model';

/**
 * A line of the ledger as it shows.
 */
export type LedgerLineView = {
    /**
     * Tells the line apart from the others, its entry.
     */
    key: string,
    /**
     * The day it is booked on, formatted.
     */
    postingDate: string,
    /**
     * The entry by its number, like 'Entry 12'.
     */
    entry: string,
    /**
     * The number of the document, or an empty string for none.
     */
    documentReference: string,
    /**
     * What was booked.
     */
    text: string,
    /**
     * The amount on the debit side formatted, or an empty string.
     */
    debit: string,
    /**
     * The amount on the credit side formatted, or an empty string.
     */
    credit: string,
    /**
     * The balance after the line.
     */
    balance: LedgerBalanceView
};
