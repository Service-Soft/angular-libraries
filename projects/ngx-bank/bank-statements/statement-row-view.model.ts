/**
 * A statement as the table of the statements shows it.
 */
export type StatementRowView = {
    /**
     * The id of the statement.
     */
    id: string,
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
    closingBalance: string,
    /**
     * When it was imported, formatted.
     */
    importedAt: string
};
