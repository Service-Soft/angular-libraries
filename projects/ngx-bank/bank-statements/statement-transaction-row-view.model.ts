/**
 * A transaction of a statement as its table shows it.
 */
export type StatementTransactionRowView = {
    /**
     * The id of the transaction.
     */
    id: string,
    /**
     * The day it was booked on, formatted.
     */
    bookingDate: string,
    /**
     * Who paid or was paid, or an empty string when the bank names nobody.
     */
    counterparty: string,
    /**
     * The text the payer gave it, or an empty string.
     */
    remittanceInformation: string,
    /**
     * Its amount, formatted, negative for money paid.
     */
    amount: string
};
