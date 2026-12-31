import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { ServiceSlot, TargetSlot } from './definition-slot.type';

/**
 * What a relation to many entities through a join table says about itself, with every value set.
 */
export type ManyToManyPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, object[], M> & ServiceSlot<M> & {
    /**
     * The kind of the relation.
     */
    type: 'manyToMany',
    /**
     * The class of the other entities, or their name.
     */
    target: TargetSlot<M>,
    /**
     * The property of the other entities that points back, like zibri's inverseSide.
     */
    inverseSide: string,
    /**
     * The property of the other entities that names them, like 'name'. The user searches by it.
     */
    label: string
};