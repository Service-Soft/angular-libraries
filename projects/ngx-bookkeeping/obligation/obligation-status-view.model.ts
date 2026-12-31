import { BadgeColor } from '@service-soft/ui/badge';

/**
 * How far an obligation is, as its badge shows it.
 */
export type ObligationStatusView = {
    /**
     * The text of the badge.
     */
    label: string,
    /**
     * The color of the badge, which its text says the same as.
     */
    color: BadgeColor
};