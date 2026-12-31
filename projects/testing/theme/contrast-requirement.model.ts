import { ColorScheme } from './color-scheme.type';

/**
 * A pair of color tokens that is shown on top of each other, and the contrast it needs.
 */
export type ContrastRequirement = {
    /**
     * The token of the content, without the '--color-' prefix.
     */
    foreground: string,
    /**
     * The token of the area behind the content, without the '--color-' prefix.
     */
    background: string,
    /**
     * The minimal contrast ratio, eg. 4.5 for 4.5:1.
     */
    minimum: number,
    /**
     * The color scheme the content is always drawn in, while the area behind it follows the mode of the page, like the
     * content of surface-inverse, which is dark mode on a page in either. Without it, both are in the same mode.
     */
    foregroundScheme?: ColorScheme
};