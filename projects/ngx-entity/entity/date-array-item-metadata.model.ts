import { DateArrayItemShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * What the dates or date ranges of an array say about themselves, with every value set: they show in a table, with the
 * inputs that add one below it.
 */
export type DateArrayItemMetadata<T> = DateArrayItemShape<T, EntityMetadataMode>;

/**
 * What the dates or date ranges of an array say about themselves: every value that differs from its default.
 */
export type DateArrayItemMetadataInput<T> = Pick<DateArrayItemMetadata<T>, 'type'> & Partial<Omit<DateArrayItemMetadata<T>, 'type'>>;