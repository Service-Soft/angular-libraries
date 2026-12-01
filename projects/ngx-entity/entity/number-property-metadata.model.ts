import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EnumLabels } from './enum-labels.type';

/**
 * The formats of a number in a form: any number, or a whole one.
 */
export type NumberFormat = 'number' | 'integer';

/**
 * How the field of a number shows: an input to type it, or a slider between min and max. A number with an enum is a
 * select, or its members as one row of segments or as cards to choose from with 'segmented' or 'cards', which need an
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
     * The enum the value is one of, which makes the field a select of its values, or its choices with the display style
     * 'segmented' or 'cards'.
     */
    enum: Record<string, string | number> | undefined,
    /**
     * The labels of the members of the enum, by their values as strings. A member without one shows its name.
     */
    enumLabels: EnumLabels
};

/**
 * What a number property says about itself: its label, and every other value that differs from its default.
 */
export type NumberPropertyMetadataInput<T> = BasePropertyMetadataInput<T, number>
    & Partial<Omit<NumberPropertyMetadata<T>, keyof BasePropertyMetadata<T, number> | 'type'>>;