import { TransactionMatchView } from './transaction-match-view.model';

/**
 * A line of the matches of a transaction: a match, or a match that was reversed together with its reversal, which
 * cancel each other out and so show folded under one summary.
 */
export type TransactionMatchGroupView = {
    /**
     * The id of the match, or of the match reversed.
     */
    id: string,
    /**
     * What the folded line says, like "Reversed: Invoice 2026-0005 Sample Corp, €500.00", or undefined for a match
     * that shows as it is.
     */
    summary: string | undefined,
    /**
     * The match, or the match reversed and its reversal, the reversal first.
     */
    matches: TransactionMatchView[]
};