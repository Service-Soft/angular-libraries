import { BadgeColor } from '@service-soft/ui/badge';

// the color tokens of ui a label can be shown in, which are the colors of its badges.
const LABEL_COLORS: BadgeColor[] = ['neutral', 'primary', 'secondary', 'success', 'error'];

/**
 * The colors of labels. The api keeps the name of a color token, never a color value, and a label shows in the badge
 * of ui of that color.
 */
export abstract class ProjectLabelColorUtilities {
    /**
     * Gets the colors a label can have.
     * @returns The color tokens, neutral first.
     */
    static getColors(): BadgeColor[] {
        return [...LABEL_COLORS];
    }

    /**
     * Finds the badge a label shows in.
     * @param color - The name of the token the api keeps, like 'primary'.
     * @returns The color of the badge, neutral for a token ui has no badge of, like one another app wrote.
     */
    static findBadgeColor(color: string): BadgeColor {
        return LABEL_COLORS.find(candidate => candidate === color) ?? 'neutral';
    }
}
