/**
 * The texts of the balance sheet and the income statement, to translate them.
 */
export type BookkeepingStatementLabels = {
    /**
     * The select of the form of the statement.
     */
    form: string,
    /**
     * The option of the form that applies to the fiscal year, by its name, which shows first.
     */
    applyingForm: (form: string) => string,
    /**
     * The header of the positions.
     */
    position: string,
    /**
     * The result of the fiscal year.
     */
    result: string,
    /**
     * The badge of a statement of a closed fiscal year.
     */
    final: string,
    /**
     * What the statement of a closed fiscal year says about itself.
     */
    finalNote: string,
    /**
     * The badge of a statement of an open fiscal year.
     */
    preliminary: string,
    /**
     * What the statement of an open fiscal year says about itself.
     */
    preliminaryNote: string,
    /**
     * The heading of the accounts with a balance in no position of the statement.
     */
    unmapped: string,
    /**
     * What the statement says about those accounts.
     */
    unmappedText: string
};
