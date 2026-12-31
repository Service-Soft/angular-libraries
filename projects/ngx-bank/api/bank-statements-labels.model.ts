/**
 * The texts of the statements, to translate them.
 */
export type BankStatementsLabels = {
    /**
     * What screen readers call the table of the statements.
     */
    statements: string,
    /**
     * The header of the id the bank gave a statement.
     */
    statement: string,
    /**
     * When a statement was imported.
     */
    importedAt: string,
    /**
     * The version of CAMT.053 a statement was read from.
     */
    format: string,
    /**
     * The file a statement was imported from.
     */
    file: string,
    /**
     * The heading of a statement opened from the table.
     */
    statementTitle: (statement: string) => string,
    /**
     * What screen readers call the table of the transactions of a statement.
     */
    transactions: (statement: string) => string,
    /**
     * The button that closes the dialog of a statement.
     */
    close: string
};