import { NavCollapse } from './nav-collapse.type';
import { NavElement } from './nav-element.type';
import { NavHide } from './nav-hide.type';

/**
 * Whether an element of the navbar moves into the drawer, or is left out on smaller screens.
 */
type NavCollapsible = {
    /**
     * Up to which width of the screen the element is in the drawer instead of the navbar. The default comes from
     * provideNavbarConfig.
     */
    collapse?: NavCollapse,
    /**
     * Up to which width of the screen the element is left out of the navbar, without moving into the drawer, like a
     * tagline, which a phone has no room for. An element that hides is never in the drawer, whatever its
     * collapse. Always shown when there is none.
     */
    hide?: NavHide
};

/**
 * An element of a row of the navbar.
 */
export type NavbarElement = NavElement & NavCollapsible;