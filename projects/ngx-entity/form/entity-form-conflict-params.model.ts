import { EntityClass } from '@service-soft/ngx-entity/entity';

import { EntityFormConflict } from './entity-form-conflict.model';

/**
 * What the texts of the values saved meanwhile are resolved with. Internal to the form.
 */
export type EntityFormConflictParams<T> = {
    /**
     * The class of the entity.
     */
    entity: EntityClass<T>,
    /**
     * The values saved meanwhile.
     */
    conflicts: EntityFormConflict<T>[]
};