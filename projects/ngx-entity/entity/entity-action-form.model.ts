import { ButtonColor } from '@service-soft/ui/button';

import { EntityActionCallout } from './entity-action-callout.model';
import { EntityClass } from './entity-class.type';

/**
 * The form an action asks for its values with, in a dialog.
 */
export type EntityActionForm<T, A extends object> = {
    /**
     * The class of the values, in a function that runs in an injection context once the user chose the action, like
     * `() => JournalEntryReversal`, or one that loads it, like a definition the api serves.
     */
    entity: () => EntityClass<A> | Promise<EntityClass<A>>,
    /**
     * The heading of the dialog, the label of the action by default.
     */
    title?: string,
    /**
     * The text below the heading, one paragraph per item.
     */
    paragraphs?: string[],
    /**
     * The boxes below the paragraphs, like a warning that only applies to some entities.
     */
    callouts?: EntityActionCallout[],
    /**
     * The values the form starts with, on top of the defaults of its properties, like the text of the entity.
     */
    values?: (entity: T) => Partial<A>,
    /**
     * Whether Cancel asks before the values the user changed are lost, confirmDiscardActionForm of
     * provideEntityFormConfig by default.
     */
    confirmDiscard?: boolean,
    /**
     * The color of the submit button, like 'error' for an action that can't be undone. The color of provideButtonConfig
     * by default.
     */
    color?: ButtonColor
};