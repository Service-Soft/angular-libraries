/**
 * A write-down or a write-up of a fixed asset, as its dialog shows it, formatted.
 */
export type FixedAssetValueChangeRowView = {
    /**
     * The id of the change.
     */
    id: string,
    /**
     * The day it is of.
     */
    day: string,
    /**
     * Whether it is a write-down or a write-up.
     */
    kind: string,
    /**
     * By how much it changes the book value.
     */
    amount: string,
    /**
     * That it was undone, and when, or undefined while it stands.
     */
    undone: string | undefined,
    /**
     * What screen readers call the button that undoes it.
     */
    undoLabel: string
};