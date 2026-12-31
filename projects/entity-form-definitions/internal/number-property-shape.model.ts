import { EnumLabels, NumberDisplayStyle, NumberFormat, NumberOption } from '@service-soft/entity-form-definitions';

import { BasePropertyShape, PropertyDescription } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, KeysSlot } from './definition-slot.type';
import { EntityOptionsLoader } from './entity-options-loader.type';
import { NumberBound } from './number-bound.type';

/**
 * The numbers a select of a number offers: a list, or a function of the entity that resolves it.
 */
export type NumberOptions<T, M extends DefinitionMode> = NumberOption[]
    | CallbackSlot<M, (entity: Partial<T>, parent?: object) => NumberOption[]>;

/**
 * What a number property says about itself, with every value set.
 */
export type NumberPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, number, M> & {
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
     * The smallest value: a number, or a function of the entity that resolves it. A slider needs a number.
     */
    min: NumberBound<T, M> | undefined,
    /**
     * The largest value: a number, or a function of the entity that resolves it, like what is still open of a payment.
     * A slider needs a number.
     */
    max: NumberBound<T, M> | undefined,
    /**
     * The steps the value is on, counted from min, like one cent of an amount in euros: a number, or a function of the
     * entity that resolves it, like the minor unit of the currency of the entity. By default whole numbers for an
     * integer, else any number, and a hundredth of the range of a slider. A slider needs a number.
     */
    step: NumberBound<T, M> | undefined,
    /**
     * Turns the number of a slider into the text next to it, like `value => \`${value} %\``.
     */
    formatValue: CallbackSlot<M, (value: number) => string> | undefined,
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
    options: NumberOptions<T, M> | undefined,
    /**
     * What an empty field says, like what an empty value means: a text, or a function of the values of the form that
     * resolves it in the injection context of the field.
     */
    placeholder: PropertyDescription<T, M> | undefined,
    /**
     * Loads the numbers a select offers, like from the server, in place of options: when the field shows, and again
     * when one of loadOptionsDependsOn changes.
     */
    loadOptions: CallbackSlot<M, EntityOptionsLoader<T, NumberOption>> | undefined,
    /**
     * The properties whose change loads the options again, like the kind whose connections a select offers. A chosen
     * value the new options don't have is cleared.
     */
    loadOptionsDependsOn: KeysSlot<M, T> | undefined
};