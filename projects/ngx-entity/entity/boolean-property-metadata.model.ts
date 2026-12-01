import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityCondition } from './entity-condition.type';

/**
 * How the field of a boolean shows: a checkbox, a switch for a setting that applies right away, or a select of two
 * labelled answers, like 'Paid' and 'Open'.
 */
export type BooleanDisplayStyle = 'checkbox' | 'switch' | 'dropdown';

/**
 * What a boolean property says about itself, with every value set. Its field always has a value, so `required` only
 * says that the property has to be sent; `mustBeChecked` says that it has to be true.
 */
export type BooleanPropertyMetadata<T> = BasePropertyMetadata<T, boolean> & {
    /**
     * The kind of the property.
     */
    type: 'boolean',
    /**
     * How the field shows. Undefined for what the inputs of the app use, see provideInputConfig.
     */
    displayStyle: BooleanDisplayStyle | undefined,
    /**
     * Whether the user has to check the field before the form can be saved, like accepting the terms.
     */
    mustBeChecked: EntityCondition<T>,
    /**
     * The option of the select for true, with the display style 'dropdown'. The one of the config of the field by
     * default.
     */
    trueLabel: string | undefined,
    /**
     * The option of the select for false, with the display style 'dropdown'. The one of the config of the field by
     * default.
     */
    falseLabel: string | undefined
};

/**
 * What a boolean property says about itself: its label, and every other value that differs from its default.
 */
export type BooleanPropertyMetadataInput<T> = BasePropertyMetadataInput<T, boolean>
    & Partial<Omit<BooleanPropertyMetadata<T>, keyof BasePropertyMetadata<T, boolean> | 'type'>>;