import { CallbackReference } from './callback-reference.model';
import { PropertyDefinition } from './property-definition.type';

/**
 * An entity and its properties, like `Task`, as it is sent, like from an api to a frontend that builds its forms and
 * tables from it.
 */
export type EntityDefinition = {
    /**
     * The name of the entity, like 'Task', which relations to it name and callbacks of it are referenced by.
     */
    name: string,
    /**
     * Its properties, in the order they are declared.
     */
    properties: EntityPropertyDefinition[],
    /**
     * The rules of the entity as a whole, `validate` of its callbacks and of the ones of the entities it extends, which
     * a form checks before it saves.
     */
    validate: CallbackReference[]
};

/**
 * A property of an entity: its key and what it says about itself.
 */
export type EntityPropertyDefinition = {
    /**
     * The key of the property, like 'dueDate'.
     */
    key: string,
    /**
     * What the property says about itself.
     */
    definition: PropertyDefinition
};