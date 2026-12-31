import { CallbackReference } from './callback-reference.model';

/**
 * Names the callbacks of definitions alike wherever they are made, so that a reference made by an api finds the
 * callback a frontend registered for it.
 */
export abstract class CallbackReferenceUtilities {
    /**
     * Creates the reference of a callback by its default name, `<entity>.<property>.<field>`, like
     * 'Invoice.dueDate.required'. A nested object is an entity of its own, so the price of a position is
     * 'Position.price.required'.
     * @param entityName - The name of the entity, like 'Invoice'.
     * @param key - The key of the property, like 'dueDate'.
     * @param field - The field of the metadata the callback is in, like 'required', or the path to it, like
     * 'items.loadOptions' for the items of an array.
     * @returns The reference.
     */
    static createReference(entityName: string, key: string, field: string): CallbackReference {
        return { callback: `${entityName}.${key}.${field}` };
    }

    /**
     * Creates the reference of a callback of an entity as a whole by its default name, `<entity>.<field>`, like
     * 'JournalEntry.validate'. It can't be the name of a callback of a property, which has a key between them.
     * @param entityName - The name of the entity, like 'JournalEntry'.
     * @param field - The field the callback is in, like 'validate'.
     * @returns The reference.
     */
    static createEntityReference(entityName: string, field: string): CallbackReference {
        return { callback: `${entityName}.${field}` };
    }

    /**
     * Whether a value of a definition is the reference of a callback, rather than a value of its own.
     * @param value - The value, like the `required` of a property.
     * @returns Whether it is a reference.
     */
    static isReference(value: unknown): value is CallbackReference {
        return typeof value === 'object' && value != undefined && 'callback' in value && typeof value.callback === 'string';
    }
}