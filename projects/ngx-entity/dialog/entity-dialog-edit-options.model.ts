import { EntityCondition } from '@service-soft/ngx-entity/entity';
import { EntityAction } from '@service-soft/ngx-entity/service';

import { EntityDialogFormOptions } from './entity-dialog-form-options.model';
import { EntityDialogOptions } from './entity-dialog-options.model';

/**
 * What the dialog that edits an entity says, how it opens, and what the user may do in it.
 */
export type EntityDialogEditOptions<T = object> = Omit<EntityDialogOptions, 'title'> & EntityDialogFormOptions & {
    /**
     * The heading of the dialog, or a function of the entity that makes it, like `task => task.title`. The editTitle of
     * provideEntityFormConfig by default, or its viewTitle while it is read-only.
     */
    title?: string | ((entity: T) => string),
    /**
     * Whether the dialog only shows the entity, without letting the user change it, for every entity or a function of
     * it, asked again for the entity an action with `after: 'reload'` loaded. False by default.
     */
    readonly?: EntityCondition<T>,
    /**
     * Whether the dialog has a button that deletes the entity, after asking, like readonly. False by default.
     */
    canDelete?: EntityCondition<T>,
    /**
     * The question before deleting it, or a function of the entity that makes it, instead of the deleteTitle of
     * provideEntityDialogConfig.
     */
    deleteTitle?: string | ((entity: T) => string),
    /**
     * The text below that question, or a function of the entity that makes it, instead of the deleteParagraphs of
     * provideEntityDialogConfig.
     */
    deleteParagraphs?: string[] | ((entity: T) => string[]),
    /**
     * What else the user can do with the entity, as items of a menu at the heading. None by default.
     */
    actions?: EntityAction<T>[],
    /**
     * Called once the dialog is open, after `loadBeforeEdit` loaded the entity.
     */
    opened?: () => void,
    /**
     * Called once the user deleted the entity from the dialog, which then closes with undefined, as it does when they
     * close it without a change.
     */
    deleted?: (entity: T) => void
};