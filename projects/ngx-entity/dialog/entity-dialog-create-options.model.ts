import { EntityDialogFormOptions } from './entity-dialog-form-options.model';
import { EntityDialogOptions } from './entity-dialog-options.model';

/**
 * What the dialog that creates an entity says, how it opens, the values the entity starts with and what it is created
 * below.
 */
export type EntityDialogCreateOptions<T, S = unknown> = EntityDialogOptions & EntityDialogFormOptions & {
    /**
     * The values the new entity starts with, on top of the defaults of its properties, like the joinColumn of the
     * entity it belongs to.
     */
    values?: Partial<T>,
    /**
     * What the entity is created below, like `{ projectId: project.id }`, for resolveCollectionUrl of the service.
     */
    scope?: S
};