import { EntityAction } from '@service-soft/ngx-entity/service';

/**
 * An action as the editor shows it. Internal to the editor.
 */
export type EntityEditorActionView<T> = {
    /**
     * The action.
     */
    action: EntityAction<T>,
    /**
     * Whether it can be done with the entity.
     */
    enabled: boolean,
    /**
     * Its text for the entity.
     */
    label: string
};