/**
 * A transaction as the table of the transactions shows it.
 */
export type TransactionRowView = {
    /**
     * The id of the transaction.
     */
    id: string,
    /**
     * The day it was booked on, formatted.
     */
    bookingDate: string,
    /**
     * The name of its account.
     */
    account: string,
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
    amount: string,
    /**
     * How much of it is matched, or whether a match awaits an approval, as the config calls it.
     */
    status: string
};