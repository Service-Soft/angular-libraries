import { ArraySummaryItem } from './array-summary-item.model';
import { DateRange } from './date-range.model';
import { EntityConditionCallback } from './entity-condition-callback.type';
import { EntityRule } from './entity-rule.type';
import { NumberOption } from './number-option.model';
import { ObjectOption } from './object-option.model';
import { StringOption } from './string-option.model';

/**
 * The callbacks of the properties of an entity, by their keys, which both the api and the frontend take, so a
 * definition can reference them by name. Only callbacks that need nothing of a framework, like a `required` that
 * depends on another value.
 */
export type EntityCallbacks<T> = {
    [K in keyof T & string]?: PropertyCallbacks<T, NonNullable<T[K]>>
};

/**
 * The callbacks of an entity as a whole, rather than of one of its properties, with messages of the type M.
 */
export type EntityLevelCallbacks<T, M extends string = string> = {
    /**
     * The rule of the entity, translated, which the api checks like a `@ValidateCustom` of zibri, and a form before it
     * saves. `withRule` of the callback set adds it, and `translate` gives it its messages.
     */
    validate?: EntityRule<T, M>
};

/**
 * The callbacks of a property with values of the type V, by the field of its metadata they are in. Those that get the
 * values of the form get, for a property of an object of an array that shows as rows, the values of the object, and
 * the values of the entity the array is in as the second argument.
 */
export type PropertyCallbacks<T, V> = {
    /**
     * Resolves the label of the field.
     */
    displayName?: () => string,
    /**
     * Resolves the hint below the field from the values of the form.
     */
    description?: (entity: Partial<T>, parent?: object) => string,
    /**
     * Whether the property needs a value.
     */
    required?: EntityConditionCallback<T>,
    /**
     * Whether the form shows the field.
     */
    display?: EntityConditionCallback<T>,
    /**
     * Whether the field shows its value without letting the user change it.
     */
    readonly?: EntityConditionCallback<T>,
    /**
     * Whether the value of an entity that exists isn't the one it has, like the name of a customer who is a person,
     * which the server answers a pseudonym of to a user who may not read personal data.
     */
    locked?: EntityConditionCallback<T>,
    /**
     * Whether the user has to check the field of a boolean before the form can be saved.
     */
    mustBeChecked?: EntityConditionCallback<T>,
    /**
     * Creates the value a new entity starts with.
     */
    default?: () => V,
    /**
     * The values the form changes as well once the user changed this property. It gets the values with the change and those
     * before it.
     */
    change?: (values: Partial<T>, previous: Partial<T>) => Partial<T>,
    /**
     * A rule of your own a string has to meet: returns the error, or undefined for a valid text.
     */
    validate?: (text: string, entity: Partial<T>, parent?: object) => string | undefined,
    /**
     * Turns the number of a slider into the text next to it.
     */
    formatValue?: (value: number) => string,
    /**
     * Resolves the options the field offers.
     */
    options?: (entity: Partial<T>, parent?: object) => PropertyOption<V>[],
    /**
     * Loads the options the field offers, like from the server.
     */
    loadOptions?: (entity: Partial<T>, parent?: object) => Promise<PropertyOption<V>[]>,
    /**
     * Searches the options the field offers, like on the server, with what the user typed.
     */
    searchOptions?: (search: string, entity: Partial<T>, parent?: object) => Promise<PropertyOption<V>[]>,
    /**
     * Resolves the smallest value of a number.
     */
    min?: (entity: Partial<T>, parent?: object) => number | undefined,
    /**
     * Resolves the largest value of a number.
     */
    max?: (entity: Partial<T>, parent?: object) => number | undefined,
    /**
     * Resolves the steps a number is on, like the minor unit of the currency of the entity.
     */
    step?: (entity: Partial<T>, parent?: object) => number | undefined,
    /**
     * Resolves the earliest date, or the earliest start of a date range.
     */
    after?: (entity: Partial<T>, parent?: object) => Date | undefined,
    /**
     * Resolves the latest date, or the latest end of a date range.
     */
    before?: (entity: Partial<T>, parent?: object) => Date | undefined,
    /**
     * Resolves the latest start of a date range.
     */
    startBefore?: (entity: Partial<T>, parent?: object) => Date | undefined,
    /**
     * Resolves the earliest end of a date range.
     */
    endAfter?: (entity: Partial<T>, parent?: object) => Date | undefined,
    /**
     * Whether a day can be chosen, for a date, or the filter the search for the other entities of a relation always
     * has.
     */
    filter?: PropertyFilter<T, V>,
    /**
     * Whether two values of a custom field are the same.
     */
    isEqual?: (a: unknown, b: unknown) => boolean,
    /**
     * Picks the shape of the value of a oneOf from the entity.
     */
    shape?: (entity: Partial<T>, parent?: object) => string | undefined,
    /**
     * Resolves the label of the select of the shape of a oneOf.
     */
    shapeDisplayName?: () => string,
    /**
     * Resolves what an empty field of a string or a number says, from the values of the form.
     */
    placeholder?: (entity: Partial<T>, parent?: object) => string,
    /**
     * Resolves what shows below the items of an array from the values of the form, like the sums of their amounts.
     */
    summary?: (entity: Partial<T>, parent?: object) => ArraySummaryItem[],
    /**
     * Resolves the fewest items an array needs.
     */
    minItems?: (entity: Partial<T>, parent?: object) => number | undefined,
    /**
     * Resolves the most items an array may have.
     */
    maxItems?: (entity: Partial<T>, parent?: object) => number | undefined,
    /**
     * The callbacks of the shapes of a oneOf, by their names.
     */
    shapes?: OneOfShapeCallbacks<T, V>,
    /**
     * The callbacks of the items of an array.
     */
    items?: ArrayItemCallbacks<T, V extends readonly (infer I)[] ? I : unknown>,
    /**
     * The callbacks of the columns of the table of a relation to many entities, by their keys.
     */
    columns?: Record<string, RelationColumnCallbacks>
};

/**
 * An option of a field with values of the type V: a text with its label, a number with its label, or an object.
 */
// in brackets, so a union like 'a' | 'b' stays one option of a string instead of one per member
export type PropertyOption<V> = [V] extends [string] ? string | StringOption : [V] extends [number] ? NumberOption : ObjectOption<V>;

/**
 * The filter of a property with values of the type V: whether a day can be chosen, for a date or a date range, else the
 * filter the search for the other entities of a relation always has.
 */
export type PropertyFilter<T, V> = [V] extends [Date | DateRange<Date>]
    ? (day: Date, entity: Partial<T>, parent?: object) => boolean
    : (entity: Partial<T>, parent?: object) => object;

/**
 * The callbacks of the shapes of a oneOf with values of the type V, by their names: typed by the value of each shape for
 * zibri's `{ shape, value }`, else by any of the values.
 */
export type OneOfShapeCallbacks<T, V> = [V] extends [ShapedValue]
    ? { [S in V as S['shape']]?: PropertyCallbacks<T, NonNullable<S['value']>> }
    : Partial<Record<string, PropertyCallbacks<T, V>>>;

/**
 * The callbacks of the items of an array.
 */
export type ArrayItemCallbacks<T, I = unknown> = {
    /**
     * Loads the strings the input suggests, like from the server.
     */
    loadOptions?: (entity: Partial<object>) => Promise<string[]>,
    /**
     * Resolves the earliest date of an item.
     */
    after?: (entity: Partial<T>, parent?: object) => Date | undefined,
    /**
     * Resolves the latest date of an item.
     */
    before?: (entity: Partial<T>, parent?: object) => Date | undefined,
    /**
     * Whether a day can be chosen, of an item or of the start or end of a range.
     */
    filter?: (day: Date, entity: Partial<T>, parent?: object) => boolean,
    /**
     * Resolves the button that adds an item, like a translated text.
     */
    addLabel?: () => string,
    /**
     * Resolves the heading of the dialog that adds an item.
     */
    addTitle?: () => string,
    /**
     * Resolves the heading of the dialog that edits an item.
     */
    editTitle?: () => string,
    /**
     * The callbacks of the shapes of items of zibri's `{ shape, value }`, by their names, which get the item.
     */
    shapes?: OneOfShapeCallbacks<I, I>
};

/**
 * The callbacks of a column of the table of a relation to many entities.
 */
export type RelationColumnCallbacks = {
    /**
     * The text of the cell of an entity.
     */
    value?: (entity: object) => string
};

/**
 * A value of a oneOf as zibri has it, with the name of its shape.
 */
type ShapedValue = {
    /**
     * The name of the shape the value is.
     */
    shape: string,
    /**
     * The value, as that shape.
     */
    value: unknown
};