import { IconDefinition } from '@service-soft/ui/icon';

import { NavConditional } from './nav-conditional.model';
import { NavHide } from './nav-hide.type';
import { NavLogo } from './nav-logo.model';
import { NavTarget } from './nav-target.type';

/**
 * The name of the app or the site, like at the start of the navbar.
 */
export type NavTitle = NavConditional & {
    /**
     * Says that it is a title.
     */
    type: 'title',
    /**
     * The text of the title.
     */
    title: string,
    /**
     * A second line below the title, smaller, like the name of the owner below the name of a business next to its logo.
     */
    subtitle?: string,
    /**
     * An icon in front of the title.
     */
    icon?: IconDefinition,
    /**
     * A logo in front of the title, in its link, so the logo and the name are one link.
     */
    logo?: NavLogo,
    /**
     * Up to which width of the screen only the logo or the icon shows, like on a phone without room for the name. The
     * text stays the name of the link for screen readers. Always shown when there is none.
     */
    hideText?: NavHide,
    /**
     * Where the title links to, like the start page. Text without a link when there is none.
     */
    link?: NavTarget
};