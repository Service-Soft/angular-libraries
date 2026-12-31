import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, ValueSlot } from './definition-slot.type';

/**
 * A bound of a date, like zibri's `after` and `before`: always the same, or depending on the entity, like an end
 * that has to come after the start: `after: event => event.start`.
 */
export type DateBound<T, M extends DefinitionMode> = ValueSlot<M, Date>
    | CallbackSlot<M, (entity: Partial<T>, parent?: object) => Date | undefined>;

/**
 * Whether a day can be chosen, like `day => day.getDay() !== 0` for no Sundays, which may depend on the entity.
 */
export type DateFilter<T> = (day: Date, entity: Partial<T>, parent?: object) => boolean;