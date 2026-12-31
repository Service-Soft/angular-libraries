import { ToOneRelation } from '@service-soft/entity-form-definitions';

import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, ServiceSlot, TargetSlot } from './definition-slot.type';

/**
 * What a relation to one other entity says about itself, with every value set.
 */
export type ToOnePropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, never, M> & ServiceSlot<M> & {
    /**
     * The kind of the relation.
     */
    type: ToOneRelation,
    /**
     * The class of the other entity, or its name.
     */
    target: TargetSlot<M>,
    /**
     * The property that keeps the id of the other entity, like 'teamId', which the form edits.
     */
    joinColumn: string,
    /**
     * The property of the other entity that names it, like 'name'. The user searches by it.
     */
    label: string,
    /**
     * A filter the search for the other entities always has, which may depend on the entity, like
     * `() => ({ archived: false })`. None by default.
     */
    filter: CallbackSlot<M, (entity: Partial<T>, parent?: object) => object> | undefined,
    /**
     * The properties of the chosen entity that show read-only below the field, like its email, by their labels.
     */
    details: string[]
};