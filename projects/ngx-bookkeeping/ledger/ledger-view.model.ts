import { LedgerBalanceView } from './ledger-balance-view.model';
import { LedgerLineView } from './ledger-line-view.model';

/**
 * The ledger of an account as it shows.
 */
export type LedgerView = {
    /**
     * What screen readers call the table, with the account.
     */
    label: string,
    /**
     * The balance before the period.
     */
    openingBalance: LedgerBalanceView,
    /**
     * The lines of the period.
     */
    lines: LedgerLineView[],
    /**
     * The sum of the debits of the period, formatted.
     */
    debit: string,
    /**
     * The sum of the credits of the period, formatted.
     */
    credit: string,
    /**
     * The balance after the period.
     */
    closingBalance: LedgerBalanceView
};
