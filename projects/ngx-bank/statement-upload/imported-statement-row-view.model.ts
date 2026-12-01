/**
 * A statement an import stored, as the upload shows it.
 */
export type ImportedStatementRowView = {
    /**
     * The id of the statement.
     */
    id: string,
    /**
     * The account it is of, its name and IBAN.
     */
    account: string,
    /**
     * The id the bank gave it.
     */
    statement: string,
    /**
     * The period it covers, formatted.
     */
    period: string,
    /**
     * Its opening balance, formatted.
     */
    openingBalance: string,
    /**
     * Its closing balance, formatted.
     */
    closingBalance: string
};
