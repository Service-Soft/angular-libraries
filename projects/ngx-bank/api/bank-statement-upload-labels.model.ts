/**
 * The texts of the upload of a statement, to translate them.
 */
export type BankStatementUploadLabels = {
    /**
     * The button that opens the import in a dialog, and the heading of the dialog.
     */
    open: string,
    /**
     * The button that closes the dialog.
     */
    close: string,
    /**
     * The hint below the account while the file names it, which then can't be chosen.
     */
    accountFromFile: string,
    /**
     * What the account shows while the file has statements of several accounts.
     */
    severalAccounts: string,
    /**
     * The error of a file with a statement of an IBAN the tenant has no account of.
     */
    noAccountOfIban: (iban: string) => string,
    /**
     * The input of the file.
     */
    file: string,
    /**
     * The hint below the file.
     */
    fileHint: string,
    /**
     * The button that imports the file.
     */
    import: string,
    /**
     * The heading of what the import stored.
     */
    result: string,
    /**
     * How many statements were stored.
     */
    statementsImported: string,
    /**
     * How many transactions were stored.
     */
    transactionsImported: string,
    /**
     * How many statements were skipped as imported before.
     */
    statementsSkipped: string,
    /**
     * How many transactions were skipped as imported before.
     */
    transactionsSkipped: string,
    /**
     * What screen readers call the table of the statements stored.
     */
    statements: string,
    /**
     * What the view says when the file held nothing that wasn't imported before.
     */
    nothingNew: string,
    /**
     * What the view says once a file was imported.
     */
    imported: string
};