import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';

/**
 * A column of the table of a relation to many entities, of an entity of any class: the key of a property of the other
 * entity, or the key with its own label and its own text, like a summary of an object.
 */
export type RelationColumnShape<M extends DefinitionMode> = string | {
    /**
     * The key of the property of the other entity.
     */
    key: string,
    /**
     * The heading of the column.
     */
    label?: string,
    /**
     * The text of the cell of an entity.
     */
    value?: CallbackSlot<M, (entity: object) => string>
};