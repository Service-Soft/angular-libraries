/**
 * A value of a row of the statement of changes in fixed assets, as it shows.
 */
export type EBilanzFixedAssetValueView = {
    /**
     * The name of its column, like `grossCost.beginning`.
     */
    column: string,
    /**
     * The amount, formatted, or the text of NIL for one the books don't state.
     */
    amount: string,
    /**
     * Whether the books don't state it.
     */
    nil: boolean
};
