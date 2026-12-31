/**
 * A part of the text of an input that shows as a badge, like a name that stands for another one: it is deleted as a
 * whole, and the cursor never stops inside it.
 */
export type InputTextBadge = {
    /**
     * Where the badge starts in the text, counted in the UTF-16 code units a string of JavaScript is indexed by.
     */
    start: number,
    /**
     * How many characters of the text it covers, counted the same way.
     */
    length: number
};