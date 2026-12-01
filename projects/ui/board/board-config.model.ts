import { HeadingLevel } from '@service-soft/ui/heading';

/**
 * The values a board uses when its inputs are not set, and its texts.
 */
export type BoardConfig = {
    /**
     * Whether the user can move the cards.
     */
    movable: boolean,
    /**
     * The level of the headings of the columns.
     */
    headingLevel: HeadingLevel,
    /**
     * The name of the button of a card that drags it and opens its menu of moves, from what the card is called.
     */
    moveLabel: (item: string) => string,
    /**
     * Tells screen readers that the arrow keys move a card while holding alt.
     */
    keyboardHint: string,
    /**
     * The item of the menu that moves a card one place up.
     */
    moveUpLabel: string,
    /**
     * The item of the menu that moves a card one place down.
     */
    moveDownLabel: string,
    /**
     * The item of the menu that moves a card to the end of another column, from the name of that column.
     */
    moveToLabel: (column: string) => string,
    /**
     * What screen readers announce once a card moved: the card, its column, its place and how many cards the column
     * holds.
     */
    movedLabel: (item: string, column: string, position: number, count: number) => string
};
