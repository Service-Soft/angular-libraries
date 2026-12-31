import { DialogSize } from './dialog-size.type';

/**
 * How dialogs behave when their inputs, or the options the DialogService opens them with, don't say otherwise.
 */
export type DialogConfig = {
    /**
     * Whether escape closes a dialog.
     */
    closeOnEscape: boolean,
    /**
     * How wide a dialog gets at most.
     */
    size: DialogSize,
    /**
     * Whether a dialog takes the full height a modal dialog gets, whatever its content.
     */
    fullHeight: boolean,
    /**
     * Whether a dialog shows a button that closes it, next to its heading.
     */
    closeButton: boolean,
    /**
     * The name of the button that closes a dialog.
     */
    closeLabel: string
};