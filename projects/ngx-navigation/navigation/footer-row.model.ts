import { NavElement } from './nav-element.type';
import { NavRowLayout } from './nav-row-layout.type';

/**
 * A row of the footer.
 */
export type FooterRow = {
    /**
     * The elements of the row.
     */
    elements: NavElement[],
    /**
     * How the row lays out its elements: in groups by their position, the default, or in columns of the same width in
     * their order, where the position only orders them, the start first.
     */
    layout?: NavRowLayout,
    /**
     * Whether a line above the row separates it from the rows above, like the copyright from the columns with the
     * business, its opening hours and its contact.
     */
    divider?: boolean
};