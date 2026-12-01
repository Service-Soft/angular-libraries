/**
 * A line of the entry being typed.
 */
export type JournalEntryFormLine = {
    /**
     * Tells the line apart from the others while lines are added and removed.
     */
    key: number,
    /**
     * The id of the account, undefined until one is chosen.
     */
    accountId: string | undefined,
    /**
     * The amount on the debit side, undefined while there is none.
     */
    debit: number | undefined,
    /**
     * The amount on the credit side, undefined while there is none.
     */
    credit: number | undefined
};
