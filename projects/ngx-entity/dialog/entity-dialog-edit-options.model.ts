import { EntityAction } from '@service-soft/ngx-entity/service';

import { EntityDialogOptions } from './entity-dialog-options.model';

/**
 * What the dialog that edits an entity says, and what the user may do in it.
 */
export type EntityDialogEditOptions<T = object> = Omit<EntityDialogOptions, 'title'> & {
    /**
     * The heading of the dialog, or a function of the entity that makes it, like `task => task.title`. The editTitle of
     * provideEntityFormConfig by default, or its viewTitle while it is read-only.
     */
    title?: string | ((entity: T) => string),
    /**
     * Whether the dialog only shows the entity, without letting the user change it. False by default.
     */
    readonly?: boolean,
    /**
     * Whether the dialog has a button that deletes the entity, after asking. False by default.
     */
    canDelete?: boolean,
    /**
     * What else the user can do with the entity, as buttons next to Delete. None by default.
     */
    actions?: EntityAction<T>[]
};