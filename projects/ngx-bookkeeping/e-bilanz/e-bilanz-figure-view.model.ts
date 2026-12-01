/**
 * A figure of a row of the statement of changes in fixed assets the user can enter.
 */
export type EBilanzFigureView = {
    /**
     * The name of its column, like `grossCost.beginning`.
     */
    column: string,
    /**
     * The German label of its column.
     */
    label: string,
    /**
     * The name of its input, unique in the form.
     */
    name: string,
    /**
     * The figure the user entered, or undefined for none.
     */
    value: number | undefined
};
