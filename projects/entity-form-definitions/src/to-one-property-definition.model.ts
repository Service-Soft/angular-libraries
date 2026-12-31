import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { ToOneRelation } from './to-one-relation.type';

/**
 * What a relation to one other entity says about itself, with every value set. The library that reads it finds the
 * service of the other entity by its name.
 */
export type ToOnePropertyDefinition = BasePropertyDefinition<never> & {
    /**
     * The kind of the relation.
     */
    type: ToOneRelation,
    /**
     * The name of the other entity, like 'Team'.
     */
    target: string,
    /**
     * The property that keeps the id of the other entity, like 'teamId', which the form edits.
     */
    joinColumn: string,
    /**
     * The property of the other entity that names it, like 'name'. The user searches by it.
     */
    label: string,
    /**
     * The reference to the callback that makes a filter the search for the other entities always has.
     */
    filter: CallbackReference | undefined,
    /**
     * The properties of the chosen entity that show read-only below the field, like its email, by their labels.
     */
    details: string[]
};