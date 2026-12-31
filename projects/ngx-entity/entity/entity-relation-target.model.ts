import { Type } from '@angular/core';

import { EntityClass } from './entity-class.type';

/**
 * The class and the service of an entity that the relations of served definitions name, like 'Team'.
 */
export type EntityRelationTarget = {
    /**
     * The class of the entity, in a function, like the target of a relation.
     */
    target: () => EntityClass<object>,
    /**
     * The class of the EntityService of the entity, in a function, which finds the entities to choose from.
     */
    service: () => Type<unknown>
};