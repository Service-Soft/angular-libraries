import { DateDisplayStyle } from '@service-soft/entity-form-definitions';

import { BasePropertyShape } from './base-property-shape.model';
import { DateBound, DateFilter } from './date-bound.type';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';

/**
 * What a date property says about itself, with every value set.
 */
export type DatePropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, Date, M> & {
    /**
     * The kind of the property.
     */
    type: 'date',
    /**
     * How the field shows.
     */
    displayStyle: DateDisplayStyle,
    /**
     * The earliest date.
     */
    after: DateBound<T, M> | undefined,
    /**
     * The latest date.
     */
    before: DateBound<T, M> | undefined,
    /**
     * Whether a day can be chosen. The calendar doesn't offer the others.
     */
    filter: CallbackSlot<M, DateFilter<T>> | undefined,
    /**
     * The only times a date with the display style 'datetime' may have, like `['09:00', '14:30']`.
     */
    times: string[] | undefined,
    /**
     * The earliest time of any day with the display style 'datetime', like '08:00'.
     */
    minTime: string | undefined,
    /**
     * The latest time of any day with the display style 'datetime', like '18:00'.
     */
    maxTime: string | undefined
};