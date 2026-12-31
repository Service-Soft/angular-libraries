import { CallbackReference } from './callback-reference.model';
import { DateDisplayStyle } from './date-display-style.type';
import { EntityDefinition } from './entity-definition.model';
import { EnumLabels } from './enum-labels.type';
import { NumberFormat } from './number-format.type';
import { ObjectArrayDisplayStyle } from './object-array-display-style.type';
import { OneOfShapeDefinition } from './one-of-property-definition.model';
import { SerializedRegExp } from './serialized-reg-exp.model';
import { StringArrayDisplayStyle } from './string-array-display-style.type';
import { StringOption } from './string-option.model';

/**
 * What the strings of an array say about themselves, with every value set: they show as chips, or as a field of several
 * lines each.
 */
export type StringArrayItemDefinition = {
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
     * The reference to the callback that loads the strings the input suggests, in place of options.
     */
    loadOptions: CallbackReference | undefined,
    /**
     * The names of the properties whose change loads the options again.
     */
    loadOptionsDependsOn: string[] | undefined,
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
     * A pattern the whole of an item has to match, as a string or with its flags.
     */
    regex: string | SerializedRegExp | undefined
};

/**
 * What the numbers of an array say about themselves, with every value set: they show as chips.
 */
export type NumberArrayItemDefinition = {
    /**
     * The kind of the items.
     */
    type: 'number',
    /**
     * The enum the items are of, which makes the chips choose from the names of its members.
     */
    enum: Record<string, string | number> | undefined,
    /**
     * The labels of the members of the enum, by their values as strings. A member without one shows its name.
     */
    enumLabels: EnumLabels,
    /**
     * Any number, or a whole one.
     */
    format: NumberFormat,
    /**
     * The smallest item.
     */
    min: number | undefined,
    /**
     * The largest item.
     */
    max: number | undefined,
    /**
     * Whether the user searches the members of the enum of the multi select by typing, for many of them. Not searched
     * when left out, as by a definition made before it.
     */
    searchable?: boolean
};

/**
 * What the dates or date ranges of an array say about themselves, with every value set. Their dates are ISO strings.
 */
export type DateArrayItemDefinition = {
    /**
     * The kind of the items: a date, or a DateRange from a start to an end.
     */
    type: 'date' | 'dateRange',
    /**
     * Whether the dates are days, or days and a time of them.
     */
    displayStyle: DateDisplayStyle,
    /**
     * The earliest date, or the reference to the callback of the entity that resolves it.
     */
    after: string | CallbackReference | undefined,
    /**
     * The latest date, or the reference to the callback of the entity that resolves it.
     */
    before: string | CallbackReference | undefined,
    /**
     * The reference to the callback that says whether a day can be chosen, of an item or of the start or end of a range.
     */
    filter: CallbackReference | undefined
};

/**
 * What the objects of an array say about themselves, with every value set.
 */
export type ObjectArrayItemDefinition = {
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
     * The definition of the properties of the objects.
     */
    cls: EntityDefinition,
    /**
     * The properties the table shows, by their keys, else every one the form displays.
     */
    columns: string[] | undefined,
    /**
     * The button that adds an object, like 'Add position'. The one of the config of the field by default. A text, or the reference to the callback that resolves it.
     */
    addLabel: string | CallbackReference | undefined,
    /**
     * The heading of the dialog that adds an object. The one of the config of the field by default. A text, or the reference to the callback that resolves it.
     */
    addTitle: string | CallbackReference | undefined,
    /**
     * The heading of the dialog that edits an object. The one of the config of the field by default. A text, or the reference to the callback that resolves it.
     */
    editTitle: string | CallbackReference | undefined
};

/**
 * What the items of an array of zibri's `{ shape, value }` say about themselves, with every value set: a table of them,
 * whose dialog asks for the shape before the field of the value. The callbacks a shape references get the item.
 */
export type OneOfArrayItemDefinition = {
    /**
     * The kind of the items.
     */
    type: 'oneOf',
    /**
     * What an item can be, by name.
     */
    shapes: Record<string, OneOfShapeDefinition>,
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
     * The button that adds an item, like 'Add contact'. The one of the config of the field by default. A text, or the reference to the callback that resolves it.
     */
    addLabel: string | CallbackReference | undefined,
    /**
     * The heading of the dialog that adds an item. The one of the config of the field by default. A text, or the reference to the callback that resolves it.
     */
    addTitle: string | CallbackReference | undefined,
    /**
     * The heading of the dialog that edits an item. The one of the config of the field by default. A text, or the reference to the callback that resolves it.
     */
    editTitle: string | CallbackReference | undefined
};

/**
 * What the items of an array say about themselves, by their `type`, with every value set.
 */
export type ArrayItemDefinition = StringArrayItemDefinition
    | NumberArrayItemDefinition
    | DateArrayItemDefinition
    | ObjectArrayItemDefinition
    | OneOfArrayItemDefinition;