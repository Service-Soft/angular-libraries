/**
 * What is selected of the text of an input, or where its cursor is, when start and end are the same.
 */
export type InputTextSelection = {
    /**
     * Where the selection starts.
     */
    start: number,
    /**
     * Where the selection ends.
     */
    end: number
};