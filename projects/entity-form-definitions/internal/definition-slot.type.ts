import { CallbackReference, DateRange, EntityDefinition, SerializedRegExp } from '@service-soft/entity-form-definitions';

import { DefinitionMode, LiveMode } from './definition-mode.model';

// The types that differ between the modes. Each is resolved by the mode alone, so a shape of a mode is a plain type,
// and the shapes of the live mode are the metadata of the library itself.

/**
 * A callback: the function, or its CallbackReference in a definition.
 */
export type CallbackSlot<M extends DefinitionMode, F> = M extends LiveMode ? F : CallbackReference;

/**
 * A value: as it is, or as JSON holds it in a definition, a date as an ISO string.
 */
export type ValueSlot<M extends DefinitionMode, V> = M extends LiveMode ? V : SerializedValue<V>;

/**
 * A value as JSON holds it: a date as an ISO string, a date range of them, everything else as it is.
 */
export type SerializedValue<V> = V extends Date ? string : V extends DateRange<Date> ? DateRange<string> : V;

/**
 * A regular expression, or a pattern as a string: the RegExp, or a SerializedRegExp in a definition.
 */
export type RegExpSlot<M extends DefinitionMode> = string | (M extends LiveMode ? RegExp : SerializedRegExp);

/**
 * The class of an entity of a relation: a function returning it, so classes may point to each other, or its name in a
 * definition, like 'Team'.
 */
export type TargetSlot<M extends DefinitionMode> = M extends LiveMode ? () => M['entityClass'] : string;

/**
 * The class of a nested object: a function returning it, or the definition of its own properties, inline.
 */
export type NestedSlot<M extends DefinitionMode> = M extends LiveMode ? () => M['entityClass'] : EntityDefinition;

/**
 * Keys of the properties of an entity: typed by its class when live, plain names in a definition.
 */
export type KeysSlot<M extends DefinitionMode, T> = M extends LiveMode ? EntityKey<T>[] : string[];

/**
 * The key of a property of an entity, or any name for one whose class isn't known, like the `object` of an entity a
 * definition describes.
 */
export type EntityKey<T> = [keyof T & string] extends [never] ? string : keyof T & string;

/**
 * The service of a relation, which only the library has, so a definition leaves it out and the library finds it by
 * the name of the entity.
 */
// unknown, not an empty object: a shape intersected with unknown is the shape itself
export type ServiceSlot<M extends DefinitionMode> = M extends LiveMode ? RelationServiceShape<M['service']> : unknown;

/**
 * The service of a relation, as the live shapes hold it.
 */
export type RelationServiceShape<S> = {
    /**
     * The class of the service that loads the entities of the relation, in a function.
     */
    service: () => S
};

/**
 * Makes the items of the menu of actions on an entity of a relation, where the library runs its callbacks, or the
 * reference to the callback that does, if there is one, in a definition.
 */
export type ActionsSlot<M extends DefinitionMode> = M extends LiveMode
    ? () => M['action'][]
    : CallbackReference | undefined;

/**
 * The value of a file property, nothing in a definition, which holds no file.
 */
export type FileOf<M extends DefinitionMode> = M extends LiveMode ? M['file'] : never;

/**
 * The component of a custom field: the function that loads it, or in a definition the name of a component the app
 * that reads it provides, like 'journal-entry', as a component can't be sent and only the app has it.
 */
export type ComponentSlot<M extends DefinitionMode> = M extends LiveMode ? () => Promise<M['component']> : string;