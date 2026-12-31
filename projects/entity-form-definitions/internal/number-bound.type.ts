import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';

/**
 * The smallest or the largest value of a number: a number, or a function of the entity that resolves it, like what is
 * still open of a payment. Undefined from the function for no bound.
 */
export type NumberBound<T, M extends DefinitionMode> = number
    | CallbackSlot<M, (entity: Partial<T>, parent?: object) => number | undefined>;