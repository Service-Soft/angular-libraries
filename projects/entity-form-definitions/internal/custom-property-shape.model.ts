import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, ComponentSlot } from './definition-slot.type';

/**
 * What a property with a field of its own says about itself, with every value set.
 */
export type CustomPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, unknown, M> & {
    /**
     * The kind of the property.
     */
    type: 'custom',
    /**
     * Loads the component of its field, or names it in a definition.
     */
    component: ComponentSlot<M>,
    /**
     * Whatever else the component needs, which it reads from the metadata of its property. Only what JSON holds, in a
     * definition.
     */
    data: unknown,
    /**
     * Whether two values are the same, which decides whether the user changed the value. Undefined compares them by
     * value.
     */
    isEqual: CallbackSlot<M, (a: unknown, b: unknown) => boolean> | undefined
};