import { EntityActionConfirm, EntityCondition } from '@service-soft/ngx-entity/entity';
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
     * What a new entity is created below, for resolveCollectionUrl of the service.
     */
    scope: unknown,
    /**
     * Whether the editor only shows the entity, asked again for the entity an action loaded again.
     */
    readonly: EntityCondition<T>,
    /**
     * Whether the user may delete the entity, like readonly.
     */
    canDelete: EntityCondition<T>,
    /**
     * Asks whether to delete the entity and deletes it, resolving with whether it did. Undefined while it creates one.
     */
    delete: ((entity: T) => Promise<boolean>) | undefined,
    /**
     * What else the user can do with the entity.
     */
    actions: EntityAction<T>[],
    /**
     * What shows next to the buttons while the entity is saved, else the savingLabel of provideEntityFormConfig.
     */
    savingLabel: string | undefined,
    /**
     * The label of the button that saves, else the saveLabel of provideEntityFormConfig.
     */
    saveLabel: string | undefined,
    /**
     * The question before saving, whatever confirmCreate and confirmSave of provideEntityFormConfig say.
     */
    confirm: EntityActionConfirm | undefined
};