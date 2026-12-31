import { CallbackReference } from './callback-reference.model';
import { GridWidth } from './grid-width.type';
import { PropertyPosition } from './property-position.model';

/**
 * What every property says about itself, with every value set. A value that is a callback where the definition was
 * made is the CallbackReference to it, which the library that reads the definition finds the callback by.
 */
export type BasePropertyDefinition<V> = {
    /**
     * The label of the field and the header of its column, like 'Due date'.
     */
    displayName: string | CallbackReference,
    /**
     * A hint below the field, like 'When the task has to be done'.
     */
    description: string | CallbackReference | undefined,
    /**
     * Whether the property needs a value: always, never, or as the referenced callback of the entity resolves it.
     */
    required: boolean | CallbackReference,
    /**
     * Whether the form shows the field: always, never, or as the referenced callback of the entity resolves it.
     */
    display: boolean | CallbackReference,
    /**
     * Whether the field shows its value without letting the user change it: always, never, or as the referenced
     * callback of the entity resolves it.
     */
    readonly: boolean | CallbackReference,
    /**
     * Whether the value of an entity that exists isn't the one it has, like personal data the user may not read: always,
     * never, or as the referenced callback of the entity resolves it. The form that edits the entity shows the field
     * read-only, finds no problem of a rule at it and never sends it.
     */
    locked: boolean | CallbackReference,
    /**
     * Whether the form that creates an entity leaves the field out, like an id the server sets.
     */
    omitForCreate: boolean,
    /**
     * Whether the form that edits an entity leaves the field out, like a value that can't change after creating.
     */
    omitForUpdate: boolean,
    /**
     * How many of the 12 columns the field takes on large, medium and small screens.
     */
    defaultWidths: [GridWidth, GridWidth, GridWidth],
    /**
     * Where the field shows in the form.
     */
    position: PropertyPosition,
    /**
     * The value a new entity starts with, a date as an ISO string, or the reference to the callback that creates it.
     */
    default: V | CallbackReference | undefined,
    /**
     * The reference to the callback that changes other values once the user changed this property, like a total that
     * follows its price.
     */
    change: CallbackReference | undefined
};