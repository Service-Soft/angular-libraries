import { IconDefinition } from '@service-soft/ui/icon';

import { NavButton } from './nav-button.model';
import { NavConditional } from './nav-conditional.model';
import { NavCustom } from './nav-custom.model';
import { NavLink } from './nav-link.model';

/**
 * Several links and buttons under one name. A menu inside of a menu opens beside it. In the drawer it is a section
 * that opens.
 */
export type NavMenu = NavConditional & {
    /**
     * Says that it is a menu.
     */
    type: 'menu',
    /**
     * The text of the button that opens the menu, its accessible name when the button shows only its icon.
     */
    name: string,
    /**
     * What is in the menu.
     */
    elements: NavMenuElement[]
} & ({
    /**
     * How the button that opens the menu looks in a row: its name, with the icon in front when it has one.
     */
    appearance?: 'name',
    /**
     * An icon in front of the name.
     */
    icon?: IconDefinition
} | {
    /**
     * How the button that opens the menu looks in a row: only its icon, like a menu of the account. The drawer has the
     * room for its name and shows both.
     */
    appearance: 'icon',
    /**
     * The icon the button shows.
     */
    icon: IconDefinition
});

/**
 * What can be inside of a menu. A custom component shows in the menu and, once the menu collapsed, in the drawer:
 * `inject(MenuComponent, { optional: true })` of `@service-soft/ui/menu` tells it which, so it can show its actions as
 * `ui-menu-item` or `ui-menu-link` in the menu.
 */
export type NavMenuElement = NavLink | NavButton | NavMenu | NavCustom;