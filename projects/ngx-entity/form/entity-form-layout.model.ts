import { EntityProperty } from '@service-soft/ngx-entity/entity';

/**
 * A field of an entity form, with what it shows right now.
 */
export type EntityFormField<T> = {
    /**
     * The property of the field.
     */
    property: EntityProperty<T>,
    /**
     * The path of the value the field edits: the joinColumn of a relation to one entity, else the key of the property,
     * after the path of the object it is in, like 'address.city'. The problems of the server have the same keys.
     */
    valueKey: string,
    /**
     * The path of the object the property is in, whose values its conditions get, or undefined for the entity itself.
     */
    path: string | undefined,
    /**
     * The tailwind classes of the columns it takes on each screen size.
     */
    classes: string,
    /**
     * Whether it needs a value.
     */
    required: boolean,
    /**
     * Whether the user may empty it although it needs a value, as a field of an optional object, which emptying all of
     * its fields leaves out.
     */
    clearable: boolean,
    /**
     * Whether it can't be changed.
     */
    readonly: boolean,
    /**
     * Whether its value isn't the one the entity has, like personal data the user may not read, so it is read-only, no
     * rule finds a problem at it and it is never sent.
     */
    locked: boolean,
    /**
     * Whether it is a checkbox or a switch next to inputs with their label above them in its row, so it keeps the space
     * of such a label and lines up with their boxes.
     */
    alignWithInputs: boolean,
    /**
     * The rows of the properties of an inline object, which take the place of a field of their own.
     */
    rows: EntityFormRow<object>[] | undefined,
    /**
     * The objects of an array that shows them as rows of their fields, which take the place of a field of its own.
     */
    array: EntityFormArray | undefined
};

/**
 * The objects of an array that shows them as rows of their fields, with what the user can do with them right now.
 */
export type EntityFormArray = {
    /**
     * The objects, in order.
     */
    items: EntityFormItem[],
    /**
     * Whether another one can be added, which the most items of the array don't allow.
     */
    canAdd: boolean,
    /**
     * Whether one can be removed, which the fewest items the array needs don't allow.
     */
    canRemove: boolean
};

/**
 * An object of an array that shows its objects as rows of their fields.
 */
export type EntityFormItem = {
    /**
     * The path of the object, like 'lines.0'.
     */
    path: string,
    /**
     * The rows of the fields of its properties, laid out like those of the entity.
     */
    rows: EntityFormRow<object>[]
};

/**
 * What the template that shows the fields of an object of an array gets.
 */
export type EntityFormItemContext = {
    /**
     * The object.
     */
    $implicit: EntityFormItem,
    /**
     * The values of the entity the array is in, which the callbacks of its properties get as their second argument.
     */
    parent: Partial<object>
};

/**
 * A row of an entity form, 12 columns wide.
 */
export type EntityFormRow<T> = {
    /**
     * What identifies the row inside its tab.
     */
    key: string,
    /**
     * The fields, in order.
     */
    fields: EntityFormField<T>[]
};

/**
 * A tab of an entity form.
 */
export type EntityFormTab<T> = {
    /**
     * The number of the tab, from 1 on.
     */
    tab: number,
    /**
     * The label of the tab.
     */
    label: string,
    /**
     * The rows, in order.
     */
    rows: EntityFormRow<T>[]
};