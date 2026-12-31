import { ButtonColor, ButtonVariant } from '@service-soft/ui/button';
import { IconDefinition } from '@service-soft/ui/icon';

import { NavConditional } from './nav-conditional.model';
import { NavHideText } from './nav-hide-text.type';
import { NavTarget } from './nav-target.type';

/**
 * A link, to a route of the app with `route` or to another site with `url`.
 */
export type NavLink = NavConditional & NavTarget & {
    /**
     * Says that it is a link.
     */
    type: 'link',
    /**
     * The text of the link.
     */
    name: string,
    /**
     * An icon in front of the name.
     */
    icon?: IconDefinition,
    /**
     * Up to which width of the screen only the icon shows in a row, like the call of a navbar on a phone without room
     * for its name, or always, like the links to social media in a footer. The name stays the name of the link for
     * screen readers, and shows in the drawer, which lists the links below each other. Give it an icon.
     */
    hideText?: NavHideText,
    /**
     * Draws the link as a button in a row of the navbar, like the call to action of a website. Without one, it is a
     * link. In the drawer and in menus it is always a link.
     */
    variant?: ButtonVariant,
    /**
     * The color of the button that variant draws, the one of `ui-button` by default.
     */
    color?: ButtonColor
};