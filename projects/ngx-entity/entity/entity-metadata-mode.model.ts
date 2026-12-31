import { Type } from '@angular/core';
import { LiveMode } from '@service-soft/entity-form-definitions/internal';

import { EntityAction } from './entity-action.model';
import { EntityClass } from './entity-class.type';
import { EntityFile } from './entity-file.type';

/**
 * What the metadata of a property holds where a definition holds a reference or nothing: the classes, services,
 * components and files of Angular.
 */
export type EntityMetadataMode = LiveMode & {
    /**
     * The class of an entity, whose decorators describe its properties.
     */
    entityClass: EntityClass<object>,
    /**
     * The class of the EntityService that loads the entities of a relation.
     */
    service: Type<unknown>,
    /**
     * The component a custom field loads.
     */
    component: Type<unknown>,
    /**
     * The value of a file property.
     */
    file: EntityFile,
    /**
     * An item of the menu of actions at the heading of the dialog that edits an entity of a relation.
     */
    action: EntityAction<object>
};