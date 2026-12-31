import { EntityActionConfirm, EntityCondition } from '@service-soft/ngx-entity/entity';
import { IconDefinition } from '@service-soft/ui/icon';
import { MenuItemColor } from '@service-soft/ui/menu';

/**
 * What an item of the menu above an entity table does with the selected entities, like recording every selected
 * draft. The table makes its rows selectable for it, and loads its page again once it ran.
 */
export type EntityBulkAction<T> = {
    /**
     * The text of the item, like 'Record'.
     */
    label: string,
    /**
     * The icon before the label, like the one of the action on a row.
     */
    icon?: IconDefinition,
    /**
     * What it does with the selected entities it applies to. The table waits for it, and an error goes to the
     * ErrorHandler.
     */
    run: (entities: T[]) => unknown,
    /**
     * Which of the selected entities it is done with, for every entity or a function of it, like only the drafts. The
     * item is disabled while it applies to none of them. Every one by default.
     */
    appliesTo?: EntityCondition<T>,
    /**
     * The question to ask before it is done, like 'Record the selected expenses?', or a function of the entities it is
     * done with, which asks nothing when it resolves undefined. None by default.
     */
    confirm?: EntityActionConfirm | ((entities: T[]) => EntityActionConfirm | undefined),
    /**
     * The color of the item: neutral, or error for one that takes something away, like deleting. Neutral by default.
     */
    color?: MenuItemColor
};