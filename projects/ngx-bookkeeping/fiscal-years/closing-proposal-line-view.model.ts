/**
 * A line of an entry proposed before closing, as it shows.
 */
export type ClosingProposalLineView = {
    /**
     * The account booked on, its number and name.
     */
    account: string,
    /**
     * The amount on the debit side formatted, or an empty string.
     */
    debit: string,
    /**
     * The amount on the credit side formatted, or an empty string.
     */
    credit: string
};
