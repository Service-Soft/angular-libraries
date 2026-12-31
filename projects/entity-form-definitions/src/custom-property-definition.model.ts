import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';

/**
 * What a property with a field of its own says about itself, with every value set.
 */
export type CustomPropertyDefinition = BasePropertyDefinition<unknown> & {
    /**
     * The kind of the property.
     */
    type: 'custom',
    /**
     * The name of the component of its field, which the app reading the definition provides, like 'journal-entry': a
     * component can't be sent, and only the app has it.
     */
    component: string,
    /**
     * Whatever else the component needs, as JSON holds it.
     */
    data: unknown,
    /**
     * The reference to the callback that says whether two values are the same. Undefined compares them by value.
     */
    isEqual: CallbackReference | undefined
};