import { BankTransactionStatus } from 'zibri-contract';

/**
 * Which transactions the filter of their status shows: every one, or those of a status the api filters by, with
 * something open or matched in full.
 */
export type TransactionStatusFilter = 'all' | BankTransactionStatus;
