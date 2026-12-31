import { CallbackReference } from './callback-reference.model';

/**
 * A column of the table of a relation to many entities: the key of a property of the other entity, or the key with its
 * own label and its own text, like a summary of an object.
 */
export type RelationColumnDefinition = string | {
    /**
     * The key of the property of the other entity.
     */
    key: string,
    /**
     * The heading of the column.
     */
    label?: string,
    /**
     * The reference to the callback that makes the text of the cell of an entity.
     */
    value?: CallbackReference
};