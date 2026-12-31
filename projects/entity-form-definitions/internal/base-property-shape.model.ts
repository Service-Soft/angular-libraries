import { EntityConditionCallback, GridWidth } from '@service-soft/entity-form-definitions';

import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, ValueSlot } from './definition-slot.type';
import { PositionShape } from './position-shape.model';

/**
 * A rule about a property that is either always the same or depends on the entity, like a field that is only required
 * while another one is set: `required: task => task.done === true`. It gets the values of the form, so any of them may
 * still be missing. A property of an object of an array that shows as rows gets the values of the object, and the values
 * of the entity the array is in as the second argument, like `readonly: (line, entry) => entry?.posted === true`. A
 * form gives it whether it creates the entity or edits it as the third, like `readonly: (task, _, mode) => mode === 'update'`.
 */
export type EntityCondition<T, M extends DefinitionMode> = boolean | CallbackSlot<M, EntityConditionCallback<T>>;

/**
 * A text of a property, like its label: the text itself, or a callback that resolves it.
 */
export type PropertyText<M extends DefinitionMode> = string | CallbackSlot<M, () => string>;

/**
 * The hint below the field of a property: the text itself, or a callback of the values of the form that resolves it,
 * like a hint that says what the value of another field asks for. It gets the values of the form, so any of them may
 * still be missing.
 */
export type PropertyDescription<T, M extends DefinitionMode> = string | CallbackSlot<M, (entity: Partial<T>, parent?: object) => string>;

/**
 * The value a new entity starts with: the value itself, or a callback that creates it, like `() => new Date()`.
 */
export type PropertyDefault<V, M extends DefinitionMode> = ValueSlot<M, V> | CallbackSlot<M, () => V> | undefined;

/**
 * What every property says about itself, with every value set.
 */
export type BasePropertyShape<T, V, M extends DefinitionMode> = {
    /**
     * The label of the field and the header of its column, like 'Due date'.
     */
    displayName: PropertyText<M>,
    /**
     * A hint below the field, like 'When the task has to be done', or a callback of the values of the form that
     * resolves it.
     */
    description: PropertyDescription<T, M> | undefined,
    /**
     * Whether the property needs a value. True by default.
     */
    required: EntityCondition<T, M>,
    /**
     * Whether the form shows the field.
     */
    display: EntityCondition<T, M>,
    /**
     * Whether the field shows its value without letting the user change it.
     */
    readonly: EntityCondition<T, M>,
    /**
     * Whether the value of an entity that exists isn't the one it has, like personal data the user may not read, which
     * the server answered masked or not at all. The form that edits the entity shows the field read-only, finds no
     * problem of a rule at it and never sends it, while the one that creates an entity lets the user fill it in. The
     * value of an object or of the items of an array is sent whole once another of its values changed: lock the
     * property that holds them.
     */
    locked: EntityCondition<T, M>,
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
    position: PositionShape<M>,
    /**
     * The value a new entity starts with.
     */
    default: PropertyDefault<V, M>,
    /**
     * The values the form changes as well once the user changed this property, or a value inside it like the one of a row,
     * like a total that follows its price:
     * `change: order => ({ total: (order.price ?? 0) * (order.quantity ?? 0) })`. It gets the values with the change
     * and those before it, and the form merges what it returns into them. Or what it resolves to, once it does, for a promise, like what the server
     * reads from a file the user chose.
     */
    // returns object, not Partial<T>: a registry keeps the metadata of every class as the one of never, which only works
    // for functions that take the entity, not for ones that return it
    change: CallbackSlot<M, (values: Partial<T>, previous: Partial<T>) => object | Promise<object>> | undefined
};