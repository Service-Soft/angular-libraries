import { ExpenseModel } from 'zibri-contract';

/**
 * What the dialog of an expense shows: a new expense, a draft to change, or a recorded expense to correct.
 */
export type ExpenseDialogData = {
    /**
     * The draft to change, or the recorded expense to correct. Undefined for a new expense.
     */
    expense: ExpenseModel | undefined,
    /**
     * Whether the dialog corrects the recorded expense.
     */
    correcting: boolean
};