import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { DateDisplayStyle } from './date-display-style.type';
import { DateRange } from './date-range.model';

/**
 * What a date range property says about itself, with every value set. Its dates are ISO strings.
 */
export type DateRangePropertyDefinition = BasePropertyDefinition<DateRange<string>> & {
    /**
     * The kind of the property.
     */
    type: 'dateRange',
    /**
     * Whether the start and the end are days, or days and a time of them.
     */
    displayStyle: DateDisplayStyle,
    /**
     * The earliest start, or the reference to the callback of the entity that resolves it.
     */
    after: string | CallbackReference | undefined,
    /**
     * The latest end, or the reference to the callback of the entity that resolves it.
     */
    before: string | CallbackReference | undefined,
    /**
     * The reference to the callback that says whether a day can be the start or the end.
     */
    filter: CallbackReference | undefined,
    /**
     * The latest start, before the end and before, or the reference to the callback of the entity that resolves it.
     */
    startBefore: string | CallbackReference | undefined,
    /**
     * The earliest end, after the start and after, or the reference to the callback of the entity that resolves it.
     */
    endAfter: string | CallbackReference | undefined,
    /**
     * The label of the input of the start, the one of the config of the field by default.
     */
    startLabel: string | undefined,
    /**
     * The label of the input of the end, the one of the config of the field by default.
     */
    endLabel: string | undefined
};