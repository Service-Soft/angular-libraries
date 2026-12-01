import { BadgeColor } from '@service-soft/ui/badge';

/**
 * A label of a task as its card shows it.
 */
export type TaskCardLabelView = {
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
