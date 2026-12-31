import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { RelationColumnDefinition } from './relation-column-definition.model';

/**
 * What a relation to many other entities says about itself, with every value set. The library that reads it finds the
 * service of the other entities by their name.
 */
export type OneToManyPropertyDefinition = BasePropertyDefinition<never> & {
    /**
     * The kind of the relation.
     */
    type: 'oneToMany',
    /**
     * The name of the other entities, like 'Task'.
     */
    target: string,
    /**
     * The manyToOne property of the other entities that points back, like 'project', whose joinColumn they are filtered
     * and created with.
     */
    inverseSide: string,
    /**
     * The columns of the table of the other entities, by the keys of their properties, or with a label and a text of
     * their own.
     */
    columns: RelationColumnDefinition[],
    /**
     * Whether the table creates other entities: always, never, or as the referenced callback resolves it.
     */
    canCreate: boolean | CallbackReference,
    /**
     * Whether the table lets the user change the other entities, else it opens them read-only: always, never, or as the
     * referenced callback of each resolves it.
     */
    canUpdate: boolean | CallbackReference,
    /**
     * Whether the table deletes other entities, after asking: always, never, or as the referenced callback of each
     * resolves it.
     */
    canDelete: boolean | CallbackReference,
    /**
     * The reference to the callback that makes the items of the menu of actions at the heading of the dialog that edits
     * another entity. None without one.
     */
    actions: CallbackReference | undefined
};