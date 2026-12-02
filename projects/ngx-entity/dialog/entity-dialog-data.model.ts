import { EntityAction, EntityService } from '@service-soft/ngx-entity/service';

/**
 * What the dialog that creates or edits an entity gets. Internal to the dialogs.
 */
export type EntityDialogData<T extends object> = {
    /**
     * The service that saves the entity.
     */
    service: EntityService<T>,
    /**
     * The entity to edit, undefined to create one.
     */
    entity: T | undefined,
    /**
     * The heading of the dialog, the one of the editor by default.
     */
    title: string | undefined,
    /**
     * The values a new entity starts with, on top of the defaults of its properties.
     */
    createValues: Partial<T>,
    /**
     * Whether the editor only shows the entity.
     */
    readonly: boolean,
    /**
     * Asks whether to delete the entity and deletes it, resolving with whether it did. Undefined when the user may not
     * delete it.
     */
    delete: (() => Promise<boolean>) | undefined,
    /**
     * What else the user can do with the entity.
     */
    actions: EntityAction<T>[]
};