/**
 * The texts of the bank accounts, to translate them.
 */
export type BankAccountsLabels = {
    /**
     * What screen readers call the table of the accounts.
     */
    accounts: string,
    /**
     * The heading of the form that adds an account, and its button.
     */
    add: string,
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
     * What the view says once it added an account.
     */
    added: (name: string) => string
};
