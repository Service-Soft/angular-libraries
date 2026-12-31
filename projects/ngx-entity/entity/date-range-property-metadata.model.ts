import { DateRangePropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { DateRange } from './date-range.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * What a date range property says about itself, with every value set, like the stay of a booking.
 */
export type DateRangePropertyMetadata<T> = DateRangePropertyShape<T, EntityMetadataMode>;

/**
 * What a date range property says about itself: its label, and every other value that differs from its default.
 */
export type DateRangePropertyMetadataInput<T> = BasePropertyMetadataInput<T, DateRange>
    & Partial<Omit<DateRangePropertyMetadata<T>, keyof BasePropertyMetadata<T, DateRange> | 'type'>>;