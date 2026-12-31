import { StringDisplayStyle as SharedStringDisplayStyle, StringFormat as SharedStringFormat, StringOption as SharedStringOption } from '@service-soft/entity-form-definitions';
import { StringOptions as StringOptionsShape, StringPropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * The formats of a string, like in zibri. `phone` is a number in international format, like '+4915112345678'.
 */
export type StringFormat = SharedStringFormat;

/**
 * How the field of a string shows: one line, several for a longer text, one line that suggests its options, or a select
 * of its options with 'dropdown'. A string with an enum is a select, or its members as one row of segments or as cards
 * to choose from with 'segmented' or 'cards', which need an enum.
 */
export type StringDisplayStyle = SharedStringDisplayStyle;

/**
 * One of the texts the field of a string offers, with a label of its own, like the name of an entity whose id the
 * property keeps. A plain string is its own label.
 */
export type StringOption = SharedStringOption;

/**
 * The texts the field of a string offers: a list, or a function of the entity that resolves it.
 */
export type StringOptions<T> = StringOptionsShape<T, EntityMetadataMode>;

/**
 * What a string property says about itself, with every value set.
 */
export type StringPropertyMetadata<T> = StringPropertyShape<T, EntityMetadataMode>;

/**
 * What a string property says about itself: its label, and every other value that differs from its default.
 */
export type StringPropertyMetadataInput<T> = BasePropertyMetadataInput<T, string>
    & Partial<Omit<StringPropertyMetadata<T>, keyof BasePropertyMetadata<T, string> | 'type'>>;