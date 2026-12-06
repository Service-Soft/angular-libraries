import { EntityOptionsLoader } from './entity-options-loader.type';
import { EnumLabels } from './enum-labels.type';
import { NumberFormat } from './number-property-metadata.model';

/**
 * How the strings of an array show: as chips, or as a field of several lines each, like the paragraphs of a text.
 */
export type StringArrayDisplayStyle = 'chips' | 'textarea';

/**
 * What the strings of an array say about themselves, with every value set: they show as chips, or as a field of several
 * lines each.
 */
export type StringArrayItemMetadata = {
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
     * Strings the input suggests while the user types, like tags used before.
     */
    options: string[] | undefined,
    /**
     * Loads the strings the input suggests, like from the server, in place of options: once when the field shows, with
     * the values the form has then.
     */
    loadOptions: EntityOptionsLoader<object, string> | undefined,
    /**
     * Whether only the options can be chosen, nothing the user types.
     */
    restrictToOptions: boolean,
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
    regex: RegExp | string | undefined
};

/**
 * What the numbers of an array say about themselves, with every value set: they show as chips.
 */
export type NumberArrayItemMetadata = {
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
    max: number | undefined
};

/**
 * What the strings of an array say about themselves: every value that differs from its default.
 */
export type StringArrayItemMetadataInput = Pick<StringArrayItemMetadata, 'type'> & Partial<Omit<StringArrayItemMetadata, 'type'>>;

/**
 * What the numbers of an array say about themselves: every value that differs from its default.
 */
export type NumberArrayItemMetadataInput = Pick<NumberArrayItemMetadata, 'type'> & Partial<Omit<NumberArrayItemMetadata, 'type'>>;