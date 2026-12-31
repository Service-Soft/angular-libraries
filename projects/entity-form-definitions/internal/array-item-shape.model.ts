import { DateDisplayStyle, EnumLabels, NumberArrayItemDefinition, ObjectArrayDisplayStyle, StringArrayDisplayStyle, StringOption } from '@service-soft/entity-form-definitions';

import { PropertyText } from './base-property-shape.model';
import { DateBound, DateFilter } from './date-bound.type';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, KeysSlot, NestedSlot, RegExpSlot } from './definition-slot.type';
import { EntityOptionsLoader } from './entity-options-loader.type';
import { OneOfShape } from './one-of-property-shape.model';

/**
 * What the strings of an array say about themselves, with every value set: they show as chips, or as a field of several
 * lines each.
 */
export type StringArrayItemShape<T, M extends DefinitionMode> = {
    /**
     * The kind of the items.
     */
    type: 'string',
    /**
     * How they show: as chips by default, or as a field of several lines each, which can be dragged into another order.
     * Fields of several lines are typed in, so they take no enum, options, loadOptions or restrictToOptions.
     */
    displayStyle: StringArrayDisplayStyle,
    /**
     * The enum the items are of, which makes the chips choose from its values.
     */
    enum: Record<string, string> | undefined,
    /**
     * The labels of the members of the enum, by their values. A member without one shows its value.
     */
    enumLabels: EnumLabels,
    /**
     * Strings the input suggests while the user types, like tags used before, or the ones to choose from with
     * restrictToOptions, each named by a label of its own or by its value.
     */
    options: (string | StringOption)[] | undefined,
    /**
     * Loads the strings the input offers, like from the server, in place of options, each with a label of its own or
     * named by its value: when the field shows, with the values the form has then, and again when one of
     * loadOptionsDependsOn changes.
     */
    loadOptions: CallbackSlot<M, EntityOptionsLoader<T, string | StringOption>> | undefined,
    /**
     * The properties whose change loads the options again. A chosen item the new options don't have is removed.
     */
    loadOptionsDependsOn: KeysSlot<M, T> | undefined,
    /**
     * Whether only the options can be chosen, nothing the user types.
     */
    restrictToOptions: boolean,
    /**
     * Whether the user searches the options of the multi select the items are by typing, for many of them, like the
     * users of a project. Only for items that can only be chosen, of an enum or with restrictToOptions. Not searched
     * when left out, as by a definition made before it.
     */
    searchable?: boolean,
    /**
     * The least number of characters of an item.
     */
    minLength: number | undefined,
    /**
     * The most number of characters of an item.
     */
    maxLength: number | undefined,
    /**
     * A pattern the whole of an item has to match.
     */
    regex: RegExpSlot<M> | undefined
};

/**
 * What the dates or date ranges of an array say about themselves, with every value set.
 */
export type DateArrayItemShape<T, M extends DefinitionMode> = {
    /**
     * The kind of the items: a date, or a DateRange from a start to an end.
     */
    type: 'date' | 'dateRange',
    /**
     * Whether the dates are days, or days and a time of them.
     */
    displayStyle: DateDisplayStyle,
    /**
     * The earliest date.
     */
    after: DateBound<T, M> | undefined,
    /**
     * The latest date.
     */
    before: DateBound<T, M> | undefined,
    /**
     * Whether a day can be chosen, of an item or of the start or end of a range. The calendar doesn't offer the others.
     */
    filter: CallbackSlot<M, DateFilter<T>> | undefined
};

/**
 * What the objects of an array say about themselves, with every value set.
 */
export type ObjectArrayItemShape<M extends DefinitionMode> = {
    /**
     * The kind of the items.
     */
    type: 'object',
    /**
     * How they show: in a table by default, each added and edited in a dialog, or as rows of their fields, typed into
     * where they are.
     */
    displayStyle: ObjectArrayDisplayStyle,
    /**
     * Whether a line separates the rows, for objects whose fields span several lines. On small screens, where the fields
     * stack, one does either way.
     */
    divided: boolean,
    /**
     * The class whose decorators describe the properties of the objects, or their definition.
     */
    cls: NestedSlot<M>,
    /**
     * The properties the table shows, by their keys, else every one the form displays.
     */
    columns: string[] | undefined,
    /**
     * The button that adds an object, like 'Add position'. The one of the config of the field by default. A text, or a function that resolves it.
     */
    addLabel: PropertyText<M> | undefined,
    /**
     * The heading of the dialog that adds an object. The one of the config of the field by default. A text, or a function that resolves it.
     */
    addTitle: PropertyText<M> | undefined,
    /**
     * The heading of the dialog that edits an object. The one of the config of the field by default. A text, or a function that resolves it.
     */
    editTitle: PropertyText<M> | undefined
};

/**
 * What the items of an array of zibri's `{ shape, value }` say about themselves, with every value set: a table of them,
 * whose dialog asks for the shape before the field of the value. The callbacks of a shape get the item.
 */
export type OneOfArrayItemShape<M extends DefinitionMode> = {
    /**
     * The kind of the items.
     */
    type: 'oneOf',
    /**
     * What an item can be, by name.
     */
    shapes: Record<string, OneOfShape<object, M>>,
    /**
     * The label of the select of the shape, and the header of its column. The one of the config of the field by
     * default.
     */
    shapeDisplayName: string | undefined,
    /**
     * The labels of the shapes, by their names. A shape without one shows its name.
     */
    shapeLabels: EnumLabels,
    /**
     * The button that adds an item, like 'Add contact'. The one of the config of the field by default. A text, or a function that resolves it.
     */
    addLabel: PropertyText<M> | undefined,
    /**
     * The heading of the dialog that adds an item. The one of the config of the field by default. A text, or a function that resolves it.
     */
    addTitle: PropertyText<M> | undefined,
    /**
     * The heading of the dialog that edits an item. The one of the config of the field by default. A text, or a function that resolves it.
     */
    editTitle: PropertyText<M> | undefined
};

/**
 * What the items of an array say about themselves, by their `type`, with every value set. Numbers have no callbacks,
 * so theirs is the same in every mode.
 */
export type ArrayItemShape<T, M extends DefinitionMode> = StringArrayItemShape<T, M>
    | NumberArrayItemDefinition
    | DateArrayItemShape<T, M>
    | ObjectArrayItemShape<M>
    | OneOfArrayItemShape<M>;