import { NavRowItem } from '@service-soft/ngx-navigation/nav-element';
import { NavPositionGroups, NavRowLayout } from '@service-soft/ngx-navigation/navigation';

/**
 * A row of the footer as it shows: the elements whose condition holds, by where in the row they are, and its layout.
 */
export type FooterRowView = {
    /**
     * The elements of the row whose condition holds, by where in the row they are.
     */
    groups: NavPositionGroups<NavRowItem>,
    /**
     * How the row lays out its elements.
     */
    layout: NavRowLayout,
    /**
     * Whether a line above the row separates it from the rows above.
     */
    divider: boolean
};