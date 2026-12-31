import { BooleanDisplayStyle } from '@service-soft/entity-form-definitions';

import { BasePropertyShape, EntityCondition } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';

/**
 * What a boolean property says about itself, with every value set. Its field always has a value, so `required` only
 * says that the property has to be sent; `mustBeChecked` says that it has to be true.
 */
export type BooleanPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, boolean, M> & {
    /**
     * The kind of the property.
     */
    type: 'boolean',
    /**
     * How the field shows. Undefined for what the inputs of the app use.
     */
    displayStyle: BooleanDisplayStyle | undefined,
    /**
     * Whether the user has to check the field before the form can be saved, like accepting the terms.
     */
    mustBeChecked: EntityCondition<T, M>,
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