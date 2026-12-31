/**
 * How much of a transaction is matched: nothing, a part, or all of it, or whether a match of what is left awaits an
 * approval.
 */
export type TransactionMatchStatus = 'open' | 'partlyMatched' | 'awaitingApproval' | 'matched';