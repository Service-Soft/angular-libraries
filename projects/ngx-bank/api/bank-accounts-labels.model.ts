/**
 * The texts of the bank accounts, to translate them.
 */
export type BankAccountsLabels = {
    /**
     * What screen readers call the table of the accounts.
     */
    accounts: string,
    /**
     * The button that adds an account, and the heading of its dialog.
     */
    add: string,
    /**
     * The heading of the dialog that changes an account, like its name, or closes it.
     */
    edit: string,
    /**
     * The hint below the IBAN.
     */
    ibanHint: string,
    /**
     * The error of an IBAN whose check digits are wrong.
     */
    invalidIban: string,
    /**
     * The hint below the name.
     */
    nameHint: string,
    /**
     * The hint below the currency.
     */
    currencyHint: string,
    /**
     * The column that says whether an account is closed.
     */
    status: string,
    /**
     * The badge of a closed account.
     */
    closed: string,
    /**
     * The day an account was closed, in the dialog that changes it.
     */
    closedAt: string,
    /**
     * The hint below the day an account was closed.
     */
    closedAtHint: string
};