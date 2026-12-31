import { EntityFormMode } from './entity-form-mode.type';

/**
 * A callback that says yes or no of an entity, like whether a field is required. It gets the values of the form, the
 * object the property is on for a property of an item of an array, and whether the form creates the entity or edits
 * it, which a form leaves out where it doesn't know, like a field shown on its own.
 */
export type EntityConditionCallback<T> = (entity: Partial<T>, parent?: object, mode?: EntityFormMode) => boolean;