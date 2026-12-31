/**
 * A receipt of an entry as the journal shows it.
 */
export type JournalReceiptView = {
    /**
     * The id of the receipt.
     */
    id: string,
    /**
     * The name of its file, the text of the button that downloads it.
     */
    name: string,
    /**
     * Whether it proves that the goods of the entry arrived or left.
     */
    isDeliveryProof: boolean,
    /**
     * The button that says that it does, or that it doesn't, undefined where the user can't say so.
     */
    deliveryProofAction: string | undefined,
    /**
     * What screen readers call that button.
     */
    deliveryProofLabel: string,
    /**
     * Whether it can be removed: the user may post, and the entry didn't have it when its fiscal year was closed.
     */
    canRemove: boolean,
    /**
     * What screen readers call the button that removes it.
     */
    removeLabel: string
};
