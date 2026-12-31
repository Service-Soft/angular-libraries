import { BasePropertyDefinition } from './base-property-definition.model';
import { BooleanDisplayStyle } from './boolean-display-style.type';
import { CallbackReference } from './callback-reference.model';

/**
 * What a boolean property says about itself, with every value set. Its field always has a value, so `required` only
 * says that the property has to be sent; `mustBeChecked` says that it has to be true.
 */
export type BooleanPropertyDefinition = BasePropertyDefinition<boolean> & {
    /**
     * The kind of the property.
     */
    type: 'boolean',
    /**
     * How the field shows. Undefined for what the inputs of the app use.
     */
    displayStyle: BooleanDisplayStyle | undefined,
    /**
     * Whether the user has to check the field before the form can be saved, like accepting the terms: always, never, or
     * as the referenced callback of the entity resolves it.
     */
    mustBeChecked: boolean | CallbackReference,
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