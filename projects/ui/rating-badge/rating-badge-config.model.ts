import { ResponsiveValue } from '@service-soft/ui/breakpoint';

import { RatingBadgeLogo } from './rating-badge-logo.model';
import { RatingBadgeVariant } from './rating-badge-variant.type';

/**
 * The values a rating badge uses when its inputs are not set, and its texts.
 */
export type RatingBadgeConfig = {
    /**
     * The logo of the site the rating is from.
     */
    logo: RatingBadgeLogo,
    /**
     * How the badge shows the rating.
     */
    variant: RatingBadgeVariant,
    /**
     * Whether it is in two lines, with the number of reviews below the stars and no value, also by the width of the screen.
     */
    compact: ResponsiveValue<boolean>,
    /**
     * The text of the number of reviews, like '40 reviews'.
     */
    countLabel: (count: number) => string
};