/**
 * A line of an entry as the journal shows it.
 */
export type JournalLineView = {
    /**
     * The id of the line.
     */
    id: string,
    /**
     * The account booked on, its number and name.
     */
    account: string,
    /**
     * The amount on the debit side formatted, or an empty string for a line on the credit side.
     */
    debit: string,
    /**
     * The amount on the credit side formatted, or an empty string for a line on the debit side.
     */
    credit: string
};
