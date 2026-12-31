/**
 * A piece of the text of an input, as the layer behind it draws the badges: either a badge or the text between them.
 */
export type InputTextSegment = {
    /**
     * The text of the piece.
     */
    text: string,
    /**
     * Whether the piece is a badge.
     */
    badge: boolean
};