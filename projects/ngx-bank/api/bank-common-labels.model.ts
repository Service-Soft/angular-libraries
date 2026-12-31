import { BankMatchTargetType } from 'zibri-contract';

/**
 * The texts several views of the bank show, to translate them.
 */
export type BankCommonLabels = {
    /**
     * A bank account, like the select of the account whose statements show.
     */
    account: string,
    /**
     * The option of the account filter that shows every account.
     */
    allAccounts: string,
    /**
     * The IBAN of an account.
     */
    iban: string,
    /**
     * What an account is called.
     */
    name: string,
    /**
     * The currency of an account.
     */
    currency: string,
    /**
     * The day the bank booked a transaction.
     */
    bookingDate: string,
    /**
     * The day the money of a transaction counts as received or paid.
     */
    valueDate: string,
    /**
     * Who paid or was paid.
     */
    counterparty: string,
    /**
     * The IBAN of who paid or was paid.
     */
    counterpartyIban: string,
    /**
     * The text the payer gave a transaction.
     */
    remittanceInformation: string,
    /**
     * The reference the payer gave a payment.
     */
    endToEndId: string,
    /**
     * The reference the bank gave a booking.
     */
    bankReference: string,
    /**
     * An amount.
     */
    amount: string,
    /**
     * A credit note, before its number.
     */
    creditNote: string,
    /**
     * What of a transaction is not matched yet.
     */
    openAmount: string,
    /**
     * The days a list covers.
     */
    period: string,
    /**
     * The first day of the period.
     */
    periodStart: string,
    /**
     * The last day of the period.
     */
    periodEnd: string,
    /**
     * The balance at the start of a statement.
     */
    openingBalance: string,
    /**
     * The balance at the end of a statement.
     */
    closingBalance: string,
    /**
     * What each type of target of a match is called, like 'Invoice'.
     */
    targetTypes: Record<BankMatchTargetType, string>,
    /**
     * What screen readers read while a view loads.
     */
    loading: string,
    /**
     * What a view says when what it shows couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * What a view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string,
    /**
     * What a view says when the tenant has no bank account yet.
     */
    noAccounts: string
};