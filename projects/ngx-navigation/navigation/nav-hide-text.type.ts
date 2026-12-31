import { NavHide } from './nav-hide.type';

/**
 * Up to which width of the screen the name of an element is only for screen readers, leaving its icon or logo: the
 * breakpoints of NavHide, or always, like the links to social media in a footer.
 */
export type NavHideText = NavHide | 'always';