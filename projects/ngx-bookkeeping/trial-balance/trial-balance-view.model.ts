import { TrialBalanceRowView } from './trial-balance-row-view.model';

/**
 * The trial balance as it shows.
 */
export type TrialBalanceView = {
    /**
     * What screen readers call the table, with the fiscal year and the last day.
     */
    label: string,
    /**
     * A row per account booked on.
     */
    rows: TrialBalanceRowView[],
    /**
     * The sum of every debit, formatted.
     */
    debit: string,
    /**
     * The sum of every credit, formatted.
     */
    credit: string,
    /**
     * The sum of the balances on the debit side, formatted.
     */
    debitBalances: string,
    /**
     * The sum of the balances on the credit side, formatted.
     */
    creditBalances: string
};
