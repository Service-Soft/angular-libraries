/**
 * A line of an entry as the dialog of what it means for the VAT shows it.
 */
export type VatRecordsLineView = {
    /**
     * The id of the line.
     */
    id: string,
    /**
     * The number and the name of the account.
     */
    account: string,
    /**
     * The amount on the debit side, empty for none.
     */
    debit: string,
    /**
     * The amount on the credit side, empty for none.
     */
    credit: string
};