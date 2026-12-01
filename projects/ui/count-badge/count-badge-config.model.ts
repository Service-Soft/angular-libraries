import { BadgeColor } from '@service-soft/ui/badge';

import { CountBadgePlacement } from './count-badge-placement.type';

/**
 * The values a count badge uses when its inputs are not set.
 */
export type CountBadgeConfig = {
    /**
     * Its color, which it is filled with.
     */
    color: BadgeColor,
    /**
     * The highest count it shows as a number. A higher one shows as this number and a plus, like '99+'.
     */
    max: number,
    /**
     * Where it shows.
     */
    placement: CountBadgePlacement
};