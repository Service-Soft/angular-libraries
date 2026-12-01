/**
 * A position of a statement as it shows.
 */
export type StatementPositionView = {
    /**
     * The id of the position.
     */
    id: string,
    /**
     * What the position is called.
     */
    label: string,
    /**
     * The classes of the cell of its label: indented by its depth, and bold for a position with positions below it.
     */
    labelClasses: string,
    /**
     * Its amount, formatted.
     */
    amount: string,
    /**
     * Its amount in the fiscal year before, formatted, or an empty string for a statement without one.
     */
    previousAmount: string
};
