import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityOptionsLoader } from './entity-options-loader.type';
import { EnumLabels } from './enum-labels.type';

/**
 * The formats of a number in a form: any number, or a whole one.
 */
export type NumberFormat = 'number' | 'integer';

/**
 * How the field of a number shows: an input to type it, or a slider between min and max. A number with an enum, options
 * or loadOptions is a select, or its members as one row of segments or as cards to choose from with 'segmented' or 'cards', which need an
 * enum.
 */
export type NumberDisplayStyle = 'line' | 'slider' | 'segmented' | 'cards';

/**
 * What a number property says about itself, with every value set.
 */
export type NumberPropertyMetadata<T> = BasePropertyMetadata<T, number> & {
    /**
     * The kind of the property.
     */
    type: 'number',
    /**
     * How the field shows.
     */
    displayStyle: NumberDisplayStyle,
    /**
     * Whether the value may have decimals.
     */
    format: NumberFormat,
    /**
     * The smallest value.
     */
    min: number | undefined,
    /**
     * The largest value.
     */
    max: number | undefined,
    /**
     * The steps a slider moves in, from min. By default whole numbers for an integer, else a hundredth of the range.
     */
    step: number | undefined,
    /**
     * Turns the number of a slider into the text next to it, like `value => \`${value} %\``.
     */
    formatValue: ((value: number) => string) | undefined,
    /**
     * The enum the value is one of, which makes the field a select of its values, or its choices with the display style
     * 'segmented' or 'cards'.
     */
    enum: Record<string, string | number> | undefined,
    /**
     * The labels of the members of the enum, by their values as strings. A member without one shows its name.
     */
    enumLabels: EnumLabels,
    /**
     * The numbers a select offers, each with its label, in place of an enum: a list, or a function of the entity that
     * resolves it.
     */
    options: NumberOptions<T> | undefined,
    /**
     * Loads the numbers a select offers, like from the server, in place of options: once when the field shows.
     */
    loadOptions: EntityOptionsLoader<T, NumberOption> | undefined
};

/**
 * One of the numbers the select of a number property offers.
 */
export type NumberOption = {
    /**
     * What the option shows, like 'Monthly'.
     */
    label: string,
    /**
     * The number the property takes when the option is chosen.
     */
    value: number
};

/**
 * The numbers a select of a number offers: a list, or a function of the entity that resolves it.
 */
export type NumberOptions<T> = NumberOption[] | ((entity: Partial<T>) => NumberOption[]);

/**
 * What a number property says about itself: its label, and every other value that differs from its default.
 */
export type NumberPropertyMetadataInput<T> = BasePropertyMetadataInput<T, number>
    & Partial<Omit<NumberPropertyMetadata<T>, keyof BasePropertyMetadata<T, number> | 'type'>>;