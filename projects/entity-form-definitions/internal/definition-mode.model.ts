/**
 * The shapes of the metadata of a library that builds forms from it, like ngx-entity: every callback is a function, and
 * every class one of its own. The library says what the types it brings are.
 */
export type LiveMode = {
    /**
     * Says that the shapes are live.
     */
    kind: 'live',
    /**
     * The class of an entity, whose decorators describe its properties.
     */
    entityClass: unknown,
    /**
     * The class of the service that loads the entities of a relation.
     */
    service: unknown,
    /**
     * The component a custom field loads.
     */
    component: unknown,
    /**
     * The value of a file property.
     */
    file: unknown,
    /**
     * An item of the menu of actions on an entity of a relation.
     */
    action: unknown
};

/**
 * The shapes of definitions as they are sent, like from an api: every callback is a CallbackReference, and every value
 * one JSON holds.
 */
export type SerializedMode = {
    /**
     * Says that the shapes are serialized.
     */
    kind: 'serialized'
};

/**
 * Whether the shapes are live, with functions and classes, or serialized, with references.
 */
export type DefinitionMode = LiveMode | SerializedMode;