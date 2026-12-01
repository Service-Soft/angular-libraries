import { BadgeColor } from '@service-soft/ui/badge';

/**
 * What the status badge of the E-Bilanz says.
 */
export type EBilanzStatusView = {
    /**
     * The status.
     */
    label: string,
    /**
     * The color of the badge.
     */
    color: BadgeColor
};