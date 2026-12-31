import { CallbackReferenceUtilities } from './callback-reference.utilities';
import { Callback } from './callback.type';
import { EntityCallbackSet } from './entity-callback-set.model';
import { EntityCallbacks } from './entity-callbacks.model';

/**
 * Defines the callbacks of entities once, for the api and the frontend.
 */
export abstract class EntityCallbacksUtilities {
    /**
     * Defines the callbacks of the properties of an entity, which both the api and the frontend take, so a definition
     * the api sends can reference them by name, like
     * `EntityCallbacksUtilities.define<Task>('Task', { dueDate: { required: task => task.done !== true } })`.
     * Keep them in code both use, like a package of the app. A rule of the entity as a whole follows with `withRule`
     * of the set, which each app translates.
     * @param entityName - The name of the entity, the one of its class in the api, like 'Task'.
     * @param callbacks - The callbacks, by the keys of the properties and the fields they are in.
     * @returns The callbacks, by their names, like 'Task.dueDate.required', and by their properties for get, without a
     * rule, so their messages are of no type.
     */
    static define<T>(entityName: string, callbacks: EntityCallbacks<T>): EntityCallbackSet<T, never> {
        const named: Map<string, Callback> = new Map();
        for (const [key, fields] of this.findEntries(callbacks)) {
            for (const [path, callback] of this.findCallbacks('', fields)) {
                named.set(CallbackReferenceUtilities.createReference(entityName, key, path).callback, callback);
            }
        }
        return new EntityCallbackSet<T, never>(entityName, named, callbacks);
    }

    // the callbacks below a field by their paths, like 'required', or 'items.loadOptions' and 'columns.total.value' for
    // the items of an array and the columns of a relation.
    private static findCallbacks(path: string, value: unknown): [string, Callback][] {
        return this.isCallback(value) ? [[path, value]] : this.findNestedCallbacks(path, value);
    }

    private static findNestedCallbacks(path: string, value: unknown): [string, Callback][] {
        return this.findEntries(value).flatMap(([key, nested]) => this.findCallbacks(path === '' ? key : `${path}.${key}`, nested));
    }

    // Object.entries types the values of an object as any, which they aren't: they are whatever the object holds.
    private static findEntries(value: unknown): [string, unknown][] {
        return typeof value === 'object' && value != undefined ? Object.entries(value) : [];
    }

    // a function of any signature: the types of EntityCallbacks said what it takes when it was defined.
    private static isCallback(value: unknown): value is Callback {
        return typeof value === 'function';
    }
}