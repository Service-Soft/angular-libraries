/**
 * Which transactions the filter of their approval shows: every one, those a match of which awaits an approval, or those
 * without such a match.
 */
export type TransactionApprovalFilter = 'all' | 'pending' | 'none';