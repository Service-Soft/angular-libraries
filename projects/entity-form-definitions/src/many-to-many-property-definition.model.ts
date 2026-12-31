import { BasePropertyDefinition } from './base-property-definition.model';

/**
 * What a relation to many entities through a join table says about itself, with every value set. The library that
 * reads it finds the service of the other entities by their name.
 */
export type ManyToManyPropertyDefinition = BasePropertyDefinition<object[]> & {
    /**
     * The kind of the relation.
     */
    type: 'manyToMany',
    /**
     * The name of the other entities, like 'Tag'.
     */
    target: string,
    /**
     * The property of the other entities that points back, like zibri's inverseSide.
     */
    inverseSide: string,
    /**
     * The property of the other entities that names them, like 'name'. The user searches by it.
     */
    label: string
};