import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { EnumLabels } from './enum-labels.type';
import { NumberDisplayStyle } from './number-display-style.type';
import { NumberFormat } from './number-format.type';
import { NumberOption } from './number-option.model';

/**
 * What a number property says about itself, with every value set.
 */
export type NumberPropertyDefinition = BasePropertyDefinition<number> & {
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
     * The smallest value, or the reference to the callback that resolves it from the entity.
     */
    min: number | CallbackReference | undefined,
    /**
     * The largest value, or the reference to the callback that resolves it from the entity.
     */
    max: number | CallbackReference | undefined,
    /**
     * The steps the value is on, counted from min, or the reference to the callback that resolves them from the entity.
     * By default whole numbers for an integer, else any number, and a hundredth of the range of a slider.
     */
    step: number | CallbackReference | undefined,
    /**
     * The reference to the callback that turns the number of a slider into the text next to it.
     */
    formatValue: CallbackReference | undefined,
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
     * The numbers a select offers, each with its label, in place of an enum: a list, or the reference to the callback of
     * the entity that resolves it.
     */
    options: NumberOption[] | CallbackReference | undefined,
    /**
     * What an empty select says, like what an empty value means: a text, or the reference to the callback that
     * resolves it.
     */
    placeholder: string | CallbackReference | undefined,
    /**
     * The reference to the callback that loads the numbers a select offers, in place of options.
     */
    loadOptions: CallbackReference | undefined,
    /**
     * The names of the properties whose change loads the options again.
     */
    loadOptionsDependsOn: string[] | undefined
};