import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { DateDisplayStyle } from './date-display-style.type';

/**
 * What a date property says about itself, with every value set. Its dates are ISO strings.
 */
export type DatePropertyDefinition = BasePropertyDefinition<string> & {
    /**
     * The kind of the property.
     */
    type: 'date',
    /**
     * How the field shows.
     */
    displayStyle: DateDisplayStyle,
    /**
     * The earliest date, or the reference to the callback of the entity that resolves it.
     */
    after: string | CallbackReference | undefined,
    /**
     * The latest date, or the reference to the callback of the entity that resolves it.
     */
    before: string | CallbackReference | undefined,
    /**
     * The reference to the callback that says whether a day can be chosen. The calendar doesn't offer the others.
     */
    filter: CallbackReference | undefined,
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