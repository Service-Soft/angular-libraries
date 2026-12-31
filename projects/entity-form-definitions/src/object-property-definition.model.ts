import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { EntityDefinition } from './entity-definition.model';
import { ObjectDisplayStyle } from './object-display-style.type';
import { ObjectOption } from './object-option.model';

/**
 * What an object property says about itself, with every value set, like an address that is part of a customer.
 */
export type ObjectPropertyDefinition = BasePropertyDefinition<object> & {
    /**
     * The kind of the property.
     */
    type: 'object',
    /**
     * The definition of the properties of the object.
     */
    cls: EntityDefinition,
    /**
     * How the field shows.
     */
    displayStyle: ObjectDisplayStyle,
    /**
     * The properties an inline group leaves out.
     */
    omit: string[],
    /**
     * The objects a select offers, with its display style 'dropdown': a list, or the reference to the callback of the
     * entity that resolves it.
     */
    options: ObjectOption<object>[] | CallbackReference | undefined,
    /**
     * The reference to the callback that loads the objects a select offers, in place of options.
     */
    loadOptions: CallbackReference | undefined,
    /**
     * The names of the properties whose change loads the options again.
     */
    loadOptionsDependsOn: string[] | undefined
};