import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';

/**
 * Whether the table of a relation to many entities may change or delete one of them: always the same, or a function of
 * the other entity, like one that asks the permissions of the user.
 */
export type RelationCondition<R, M extends DefinitionMode> = boolean | CallbackSlot<M, (entity: Partial<R>) => boolean>;

/**
 * Whether the table of a relation to many entities may create one: always the same, or a function, like one that asks
 * the permissions of the user.
 */
export type RelationCreateCondition<M extends DefinitionMode> = boolean | CallbackSlot<M, () => boolean>;