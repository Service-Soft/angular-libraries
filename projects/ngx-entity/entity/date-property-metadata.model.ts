import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';

/**
 * How the field of a date shows: a day, or a day and a time of it.
 */
export type DateDisplayStyle = 'date' | 'datetime';

/**
 * A bound of a date, like zibri's `after` and `before`: always the same, or depending on the entity, like an end
 * that has to come after the start: `after: event => event.start`.
 */
export type DateBound<T> = Date | ((entity: Partial<T>) => Date | undefined);

/**
 * Whether a day can be chosen, like `day => day.getDay() !== 0` for no Sundays, which may depend on the entity.
 */
export type DateFilter<T> = (day: Date, entity: Partial<T>) => boolean;

/**
 * What a date property says about itself, with every value set.
 */
export type DatePropertyMetadata<T> = BasePropertyMetadata<T, Date> & {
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
    after: DateBound<T> | undefined,
    /**
     * The latest date.
     */
    before: DateBound<T> | undefined,
    /**
     * Whether a day can be chosen. The calendar doesn't offer the others.
     */
    filter: DateFilter<T> | undefined,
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

/**
 * What a date property says about itself: its label, and every other value that differs from its default.
 */
export type DatePropertyMetadataInput<T> = BasePropertyMetadataInput<T, Date>
    & Partial<Omit<DatePropertyMetadata<T>, keyof BasePropertyMetadata<T, Date> | 'type'>>;