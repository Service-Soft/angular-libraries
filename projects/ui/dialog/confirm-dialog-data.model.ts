import { ButtonColor } from '@service-soft/ui/button';

/**
 * What a ConfirmDialogComponent asks.
 */
export type ConfirmDialogData = {
    /**
     * The question, shown as the heading and the name of the dialog.
     */
    title: string,
    /**
     * Text that explains what confirming does, one paragraph per item.
     */
    paragraphs: string[],
    /**
     * The label of the button that confirms, which says what it does, like 'Delete'.
     */
    confirmButtonLabel: string,
    /**
     * The label of the button that cancels.
     */
    cancelButtonLabel: string,
    /**
     * The color of the confirm button, like 'error' for something that can't be undone. Defaults to primary.
     */
    confirmButtonColor?: ButtonColor,
    /**
     * The label of a checkbox the user has to check before they can confirm, like 'I know that every invoice of this
     * customer is deleted with it'. None by default.
     */
    confirmation?: string,
    /**
     * What confirming does, like deleting the customer, which the dialog runs and waits for, with a spinner in its
     * confirm button, before it closes with true. Escape doesn't close it meanwhile. When it fails, the error goes to
     * the ErrorHandler and the dialog stays open, so the user tries again or cancels. Without it, the dialog closes right
     * away, and whoever opened it does what was confirmed.
     */
    run?: () => Promise<unknown>
};