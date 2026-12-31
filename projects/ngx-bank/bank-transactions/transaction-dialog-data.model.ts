import { BankTransactionModel } from 'zibri-contract';

/**
 * What the dialog of a transaction opened from the table shows.
 */
export type TransactionDialogData = {
    /**
     * The transaction.
     */
    transaction: BankTransactionModel,
    /**
     * Its heading, by the day it was booked on.
     */
    title: string
};