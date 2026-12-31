import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { ActionsSlot, ServiceSlot, TargetSlot } from './definition-slot.type';
import { RelationColumnShape } from './relation-column-shape.model';
import { RelationCondition, RelationCreateCondition } from './relation-condition.type';

/**
 * What a relation to many other entities says about itself, with every value set.
 */
export type OneToManyPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, never, M> & ServiceSlot<M> & {
    /**
     * The kind of the relation.
     */
    type: 'oneToMany',
    /**
     * The class of the other entities, or their name.
     */
    target: TargetSlot<M>,
    /**
     * The manyToOne property of the other entities that points back, like 'project', whose joinColumn they are filtered
     * and created with.
     */
    inverseSide: string,
    /**
     * The columns of the table of the other entities, by the keys of their properties, or with a label and a text of
     * their own.
     */
    columns: RelationColumnShape<M>[],
    /**
     * Whether the table creates other entities.
     */
    canCreate: RelationCreateCondition<M>,
    /**
     * Whether the table lets the user change the other entities, else it opens them read-only.
     */
    canUpdate: RelationCondition<object, M>,
    /**
     * Whether the table deletes other entities, after asking.
     */
    canDelete: RelationCondition<object, M>,
    /**
     * The items of the menu of actions at the heading of the dialog that edits another entity.
     */
    actions: ActionsSlot<M>
};