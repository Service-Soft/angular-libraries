import { BadgeColor } from '@service-soft/ui/badge';

/**
 * A label of a task as a view shows it, like on a card of the board.
 */
export type ProjectLabelView = {
    /**
     * The id of the label.
     */
    id: string,
    /**
     * Its name.
     */
    name: string,
    /**
     * The color of its badge.
     */
    color: BadgeColor
};