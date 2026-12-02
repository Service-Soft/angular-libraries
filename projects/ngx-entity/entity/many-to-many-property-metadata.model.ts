import { Type } from '@angular/core';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityClass } from './entity-class.type';

/**
 * What a relation to many entities through a join table says about itself, with every value set, like the tags of an
 * article, each of which many articles have.
 */
export type ManyToManyPropertyMetadata<T> = BasePropertyMetadata<T, object[]> & {
    /**
     * The kind of the relation.
     */
    type: 'manyToMany',
    /**
     * The class of the other entities.
     */
    target: () => EntityClass<object>,
    /**
     * The property of the other entities that points back, like zibri's inverseSide.
     */
    inverseSide: string,
    /**
     * The class of the EntityService of the other entities, which finds the ones to choose from.
     */
    service: () => Type<unknown>,
    /**
     * The property of the other entities that names them, like 'name'. The user searches by it, so the filter config of
     * their service has to match it, like with iLike.
     */
    label: string
};

/**
 * What a relation to many entities through a join table says about itself: its label, the other entities, and every
 * other value that differs from its default.
 */
export type ManyToManyPropertyMetadataInput<T, R> = BasePropertyMetadataInput<T, R[]> & {
    /**
     * The class of the other entities, in a function, so the classes may point to each other.
     */
    target: () => EntityClass<R>,
    /**
     * The property of the other entities that points back, like zibri's inverseSide.
     */
    inverseSide: keyof R & string,
    /**
     * The class of the EntityService of the other entities, in a function, which finds the ones to choose from.
     */
    service: () => Type<unknown>,
    /**
     * The property of the other entities that names them, like 'name'. The user searches by it, so the filter config of
     * their service has to match it, like with iLike.
     */
    label: keyof R & string
};