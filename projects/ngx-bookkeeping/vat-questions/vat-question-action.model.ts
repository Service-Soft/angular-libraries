/**
 * A button that answers an open question about the VAT in a dialog.
 */
export type VatQuestionAction = {
    /**
     * What the button says.
     */
    label: string,
    /**
     * Whether what the dialog shows is loaded.
     */
    isEnabled: boolean,
    /**
     * Opens the dialog.
     */
    run: () => Promise<void>
};
