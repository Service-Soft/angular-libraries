import { NumberDisplayStyle as SharedNumberDisplayStyle, NumberFormat as SharedNumberFormat, NumberOption as SharedNumberOption } from '@service-soft/entity-form-definitions';
import { NumberBound as NumberBoundShape, NumberOptions as NumberOptionsShape, NumberPropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * The formats of a number in a form: any number, or a whole one.
 */
export type NumberFormat = SharedNumberFormat;

/**
 * How the field of a number shows: an input to type it, or a slider between min and max. A number with an enum, options
 * or loadOptions is a select, or its members as one row of segments or as cards to choose from with 'segmented' or 'cards', which need an
 * enum.
 */
export type NumberDisplayStyle = SharedNumberDisplayStyle;

/**
 * What a number property says about itself, with every value set.
 */
export type NumberPropertyMetadata<T> = NumberPropertyShape<T, EntityMetadataMode>;

/**
 * One of the numbers the select of a number property offers.
 */
export type NumberOption = SharedNumberOption;

/**
 * The numbers a select of a number offers: a list, or a function of the entity that resolves it.
 */
export type NumberOptions<T> = NumberOptionsShape<T, EntityMetadataMode>;

/**
 * The smallest or the largest value of a number: a number, or a function of the entity that resolves it, like what is
 * still open of a payment.
 */
export type NumberBound<T> = NumberBoundShape<T, EntityMetadataMode>;

/**
 * What a number property says about itself: its label, and every other value that differs from its default.
 */
export type NumberPropertyMetadataInput<T> = BasePropertyMetadataInput<T, number>
    & Partial<Omit<NumberPropertyMetadata<T>, keyof BasePropertyMetadata<T, number> | 'type'>>;