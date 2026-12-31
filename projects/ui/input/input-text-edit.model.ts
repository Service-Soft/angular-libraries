import { InputTextBadge } from './input-text-badge.model';

/**
 * What an edit of the text of an input with badges leaves: the text, with every badge the edit cut into removed as a
 * whole, the badges that are left, where they are now, and where the cursor goes.
 */
export type InputTextEdit = {
    /**
     * The text after the edit.
     */
    value: string,
    /**
     * The badges that are left, in the text after the edit.
     */
    badges: InputTextBadge[],
    /**
     * Where the cursor goes, when the edit cut into a badge and its text changed from what the user typed.
     */
    caret: number | undefined
};