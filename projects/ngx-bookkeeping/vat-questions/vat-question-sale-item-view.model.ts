/**
 * An item of an invoice that is asked about, as the question what was sold shows it.
 */
export type VatQuestionSaleItemView = {
    /**
     * The name of the item.
     */
    name: string,
    /**
     * The name of the kind that was sold, undefined until the user said it.
     */
    kind: string | undefined,
    /**
     * What the kind is of and what follows from it, undefined without one.
     */
    description: string | undefined
};
