import { BooleanDisplayStyle as SharedBooleanDisplayStyle } from '@service-soft/entity-form-definitions';
import { BooleanPropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * How the field of a boolean shows: a checkbox, a switch for a setting that applies right away, or a select of two
 * labelled answers, like 'Paid' and 'Open'.
 */
export type BooleanDisplayStyle = SharedBooleanDisplayStyle;

/**
 * What a boolean property says about itself, with every value set. Its field always has a value, so `required` only
 * says that the property has to be sent; `mustBeChecked` says that it has to be true.
 */
export type BooleanPropertyMetadata<T> = BooleanPropertyShape<T, EntityMetadataMode>;

/**
 * What a boolean property says about itself: its label, and every other value that differs from its default.
 */
export type BooleanPropertyMetadataInput<T> = BasePropertyMetadataInput<T, boolean>
    & Partial<Omit<BooleanPropertyMetadata<T>, keyof BasePropertyMetadata<T, boolean> | 'type'>>;