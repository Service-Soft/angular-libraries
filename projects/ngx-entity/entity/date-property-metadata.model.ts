import { DateDisplayStyle as SharedDateDisplayStyle } from '@service-soft/entity-form-definitions';
import { DateBound as DateBoundShape, DateFilter as DateFilterShape, DatePropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * How the field of a date shows: a day, or a day and a time of it.
 */
export type DateDisplayStyle = SharedDateDisplayStyle;

/**
 * A bound of a date, like zibri's `after` and `before`: always the same, or depending on the entity, like an end
 * that has to come after the start: `after: event => event.start`.
 */
export type DateBound<T> = DateBoundShape<T, EntityMetadataMode>;

/**
 * Whether a day can be chosen, like `day => day.getDay() !== 0` for no Sundays, which may depend on the entity.
 */
export type DateFilter<T> = DateFilterShape<T>;

/**
 * What a date property says about itself, with every value set.
 */
export type DatePropertyMetadata<T> = DatePropertyShape<T, EntityMetadataMode>;

/**
 * What a date property says about itself: its label, and every other value that differs from its default.
 */
export type DatePropertyMetadataInput<T> = BasePropertyMetadataInput<T, Date>
    & Partial<Omit<DatePropertyMetadata<T>, keyof BasePropertyMetadata<T, Date> | 'type'>>;