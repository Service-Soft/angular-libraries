import { Injector, Type } from '@angular/core';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityAction } from './entity-action.model';
import { EntityClass } from './entity-class.type';
import { RelationColumn, ResolvedRelationColumn } from './relation-column.model';
import { RelationCondition, RelationCreateCondition } from './relation-condition.type';

/**
 * What a relation to many other entities that point back to this one says about itself, with every value set, like the
 * tasks of a project.
 */
export type OneToManyPropertyMetadata<T> = BasePropertyMetadata<T, never> & {
    /**
     * The kind of the relation.
     */
    type: 'oneToMany',
    /**
     * The class of the other entities.
     */
    target: () => EntityClass<object>,
    /**
     * The manyToOne property of the other entities that points back, like 'project', whose joinColumn they are filtered
     * and created with.
     */
    inverseSide: string,
    /**
     * The class of the EntityService of the other entities.
     */
    service: () => Type<unknown>,
    /**
     * The columns of the table of the other entities, by the keys of their properties, or with a label and a text of
     * their own.
     */
    columns: ResolvedRelationColumn[],
    /**
     * Whether the table creates other entities, or a function of the injector of the field.
     */
    canCreate: RelationCreateCondition,
    /**
     * Whether the table lets the user change the other entities, for all of them or a function of each and the injector
     * of the field, else it opens them read-only.
     */
    canUpdate: RelationCondition<object>,
    /**
     * Whether the table deletes other entities, after asking, for all of them or a function of each and the injector of
     * the field.
     */
    canDelete: RelationCondition<object>,
    /**
     * The items of the menu of actions at the heading of the dialog that edits another entity, made with the injector
     * of the field.
     */
    actions: (injector: Injector) => EntityAction<object>[]
};

/**
 * What a relation to many other entities says about itself: its label, the other entities, and every other value that
 * differs from its default.
 */
export type OneToManyPropertyMetadataInput<T, R> = BasePropertyMetadataInput<T, never> & {
    /**
     * The class of the other entities, in a function, so the classes may point to each other.
     */
    target: () => EntityClass<R>,
    /**
     * The manyToOne property of the other entities that points back, like 'project'.
     */
    inverseSide: keyof R & string,
    /**
     * The class of the EntityService of the other entities, in a function. Its filter config has to take the
     * joinColumn of the inverse side with equals, which their table is filtered by.
     */
    service: () => Type<unknown>,
    /**
     * The columns of the table of the other entities, by the keys of their properties, or as `{ key, label?, value? }`
     * with a label and a text of their own, like `{ key: 'recurrence', value: r => summarize(r.recurrence) }`.
     */
    columns: RelationColumn<R>[],
    /**
     * Whether the table creates other entities, or a function of the injector of the field, like one that asks the
     * permissions of the user. True by default.
     */
    canCreate?: RelationCreateCondition,
    /**
     * Whether the table lets the user change the other entities, for all of them or a function of each and the injector
     * of the field, like one that is not issued yet and that the user may write, else it opens them read-only. True by
     * default.
     */
    canUpdate?: RelationCondition<R>,
    /**
     * Whether the table deletes other entities, after asking, for all of them or a function of each and the injector of
     * the field. True by default.
     */
    canDelete?: RelationCondition<R>,
    /**
     * Makes the items of the menu of actions at the heading of the dialog that edits another entity, like one that
     * sends an invoice. It gets the injector of the field, to inject the services they use, as a decorator runs before
     * there is one. None by default.
     */
    actions?: (injector: Injector) => EntityAction<R>[]
};