import { EntityRule } from '@service-soft/entity-form-definitions';

import { EntityClass } from './entity-class.type';
import { PropertyRegistryUtilities } from './property-registry.utilities';

/**
 * Adds a rule to an entity class that its properties can't say on their own, like debits and credits that have to be
 * equal, like zibri's decorator of the same name. A form runs it once every field is valid, see
 * `EntityUtilities.validateEntity`, in its injection context, so the rule can inject, like the texts of the app. It applies to a class extending this one as well. A class an api defines gets the
 * `validate` of its callbacks instead.
 * @param rule - Given the entity, returns what is wrong with it, or nothing.
 * @returns The decorator.
 */
export function ValidateCustom<T>(rule: EntityRule<T>): (target: EntityClass<T>) => void {
    return target => PropertyRegistryUtilities.registerRule(target, rule);
}