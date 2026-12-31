/**
 * How a link looks: inline for a link inside text, nav for an item of a navigation, which marks the current page,
 * nav-pill for the same, whose current page is a tinted pill instead of underlined, plain for something that keeps its
 * own look and only becomes a link, like a title or an image, subtle for text in the look of what is around it that is
 * underlined on hover, like the headlines of a news ticker, menu for an item of a menu, over its full width, pill for an
 * item of a row of pills, like the sub pages of a section, which fills the current page, and tab for an item of a row
 * of tabs, the same as pill in the look of underlined ui-tabs, which marks the current page by a bar below it, and
 * folder for an item of a row of tabs on the bottom edge of a section in surface-container, whose current page is a tab
 * in surface, the color of the section below it, which it leads into.
 */
export type LinkAppearance = 'inline' | 'nav' | 'nav-pill' | 'plain' | 'subtle' | 'menu' | 'pill' | 'tab' | 'folder';