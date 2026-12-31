/**
 * A row of a statement as it shows: a position, or an account below the position it is reported in.
 */
export type StatementPositionView = {
    /**
     * What identifies the row: the id of a position, that of its position and the id of the account for an account.
     */
    id: string,
    /**
     * The id of the row it is below, null for a position at the top.
     */
    parentId: string | null,
    /**
     * What the position is called, or the number and the name of the account.
     */
    label: string,
    /**
     * The classes of its label: bold for a position with positions below it, and an account as a detail of its
     * position. The table indents it by its depth.
     */
    labelClasses: string,
    /**
     * Its amount, formatted.
     */
    amount: string,
    /**
     * Its amount in the fiscal year before, formatted, or an empty string for an account and a statement without one.
     */
    previousAmount: string,
    /**
     * Whether the rows below it show at first: while its amount isn't 0.
     */
    expanded: boolean
};