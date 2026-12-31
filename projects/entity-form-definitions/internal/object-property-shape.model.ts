import { ObjectDisplayStyle, ObjectOption } from '@service-soft/entity-form-definitions';

import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, NestedSlot, KeysSlot } from './definition-slot.type';
import { EntityOptionsLoader } from './entity-options-loader.type';

/**
 * The fixed objects a select of an object offers: a list, or a function of the entity that resolves it.
 */
export type ObjectOptions<T, O, M extends DefinitionMode> = ObjectOption<O>[]
    | CallbackSlot<M, (entity: Partial<T>, parent?: object) => ObjectOption<O>[]>;

/**
 * What an object property says about itself, with every value set, like an address that is part of a customer.
 */
export type ObjectPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, object, M> & {
    /**
     * The kind of the property.
     */
    type: 'object',
    /**
     * The class whose decorators describe the properties of the object, or their definition.
     */
    cls: NestedSlot<M>,
    /**
     * How the field shows.
     */
    displayStyle: ObjectDisplayStyle,
    /**
     * The properties of the class an inline group leaves out.
     */
    omit: string[],
    /**
     * The objects a select offers, with its display style 'dropdown'.
     */
    options: ObjectOptions<T, object, M> | undefined,
    /**
     * Loads the objects a select offers, like from the server, in place of options: when the field shows, and again
     * when one of loadOptionsDependsOn changes.
     */
    loadOptions: CallbackSlot<M, EntityOptionsLoader<T, ObjectOption<object>>> | undefined,
    /**
     * The properties whose change loads the options again, like the kind whose connections a select offers. A chosen
     * value the new options don't have is cleared.
     */
    loadOptionsDependsOn: KeysSlot<M, T> | undefined
};