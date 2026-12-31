/**
 * The balance of a bank account as it shows: the one its latest statement closes with.
 */
export type BankBalance = {
    /**
     * The id of the account.
     */
    accountId: string,
    /**
     * What the account is called.
     */
    name: string,
    /**
     * The balance, undefined while no statement of the account is imported.
     */
    amount?: number,
    /**
     * How the balance is written: with the currency of the account.
     */
    format: Intl.NumberFormatOptions,
    /**
     * The day the balance is of, as it shows, undefined without a statement.
     */
    day?: string
};