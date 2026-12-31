import { DateDisplayStyle, DateRange } from '@service-soft/entity-form-definitions';

import { BasePropertyShape } from './base-property-shape.model';
import { DateBound, DateFilter } from './date-bound.type';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';

/**
 * What a date range property says about itself, with every value set.
 */
export type DateRangePropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, DateRange<Date>, M> & {
    /**
     * The kind of the property.
     */
    type: 'dateRange',
    /**
     * Whether the start and the end are days, or days and a time of them.
     */
    displayStyle: DateDisplayStyle,
    /**
     * The earliest start.
     */
    after: DateBound<T, M> | undefined,
    /**
     * The latest end.
     */
    before: DateBound<T, M> | undefined,
    /**
     * Whether a day can be the start or the end. The calendars don't offer the others.
     */
    filter: CallbackSlot<M, DateFilter<T>> | undefined,
    /**
     * The latest start, before the end and before.
     */
    startBefore: DateBound<T, M> | undefined,
    /**
     * The earliest end, after the start and after.
     */
    endAfter: DateBound<T, M> | undefined,
    /**
     * The label of the input of the start, the one of the config of the field by default.
     */
    startLabel: string | undefined,
    /**
     * The label of the input of the end, the one of the config of the field by default.
     */
    endLabel: string | undefined
};