import { StringArrayDisplayStyle as SharedStringArrayDisplayStyle, NumberArrayItemDefinition } from '@service-soft/entity-form-definitions';
import { StringArrayItemShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * How the strings of an array show: as chips, or as a field of several lines each, like the paragraphs of a text.
 */
export type StringArrayDisplayStyle = SharedStringArrayDisplayStyle;

/**
 * What the strings of an array say about themselves, with every value set: they show as chips, or as a field of several
 * lines each.
 */
export type StringArrayItemMetadata<T = object> = StringArrayItemShape<T, EntityMetadataMode>;

/**
 * What the numbers of an array say about themselves, with every value set: they show as chips.
 */
export type NumberArrayItemMetadata = NumberArrayItemDefinition;

/**
 * What the strings of an array say about themselves: every value that differs from its default.
 */
export type StringArrayItemMetadataInput<T = object> = Pick<StringArrayItemMetadata<T>, 'type'>
    & Partial<Omit<StringArrayItemMetadata<T>, 'type'>>;

/**
 * What the numbers of an array say about themselves: every value that differs from its default.
 */
export type NumberArrayItemMetadataInput = Pick<NumberArrayItemMetadata, 'type'> & Partial<Omit<NumberArrayItemMetadata, 'type'>>;