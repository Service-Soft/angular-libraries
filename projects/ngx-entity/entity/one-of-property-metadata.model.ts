import { OneOfPropertyShape, OneOfShape } from '@service-soft/entity-form-definitions/internal';

import { ArrayPropertyMetadataInput } from './array-property-metadata.model';
import { BasePropertyMetadataInput } from './base-property-metadata.model';
import { BooleanPropertyMetadataInput } from './boolean-property-metadata.model';
import { DatePropertyMetadataInput } from './date-property-metadata.model';
import { DateRangePropertyMetadataInput } from './date-range-property-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';
import { EnumLabels } from './enum-labels.type';
import { NumberPropertyMetadataInput } from './number-property-metadata.model';
import { ObjectPropertyMetadataInput } from './object-property-metadata.model';
import { PropertyText } from './property-text.type';
import { StringPropertyMetadataInput } from './string-property-metadata.model';

/**
 * What one of the shapes of a oneOf property says about itself, with every value set: a property of its kind, whose
 * field shows while the value is that shape.
 */
export type OneOfShapeMetadata<T> = OneOfShape<T, EntityMetadataMode>;

/**
 * What a property whose value is one of several named shapes says about itself, with every value set.
 */
export type OneOfPropertyMetadata<T> = OneOfPropertyShape<T, EntityMetadataMode>;

/**
 * What the oneOf property decides for each of its shapes: where its field is, and when it shows.
 */
type InheritedKey = 'position' | 'omitForCreate' | 'omitForUpdate' | 'display' | 'locked';

/**
 * What a shape of a kind says about itself: what a property of the kind takes, its label optional, without what the
 * oneOf property decides for it. Distributes over the variants of a kind, like those of an object.
 */
type ShapeInput<I, K extends string> = I extends unknown
    ? Omit<I, InheritedKey | 'displayName' | 'type'> & {
        /**
         * The kind of the shape.
         */
        type: K,
        /**
         * The label of the field of the shape, else its label in shapeLabels while the form asks for the shape, and
         * the displayName of the property otherwise.
         */
        displayName?: PropertyText
    }
    // a conditional type needs a branch for what isn't I, which never happens
    : never;

/**
 * What one of the shapes of a oneOf property says about itself: its kind, and what a property of the kind takes, like
 * `{ type: 'object', cls: () => S3Settings }`. It takes the label, the description, required, readonly and the widths
 * of the property, unless it sets them itself.
 */
export type OneOfShapeMetadataInput<T> = ShapeInput<StringPropertyMetadataInput<T>, 'string'>
    | ShapeInput<NumberPropertyMetadataInput<T>, 'number'>
    | ShapeInput<BooleanPropertyMetadataInput<T>, 'boolean'>
    | ShapeInput<DatePropertyMetadataInput<T>, 'date'>
    | ShapeInput<DateRangePropertyMetadataInput<T>, 'dateRange'>
    | ShapeInput<ObjectPropertyMetadataInput<T, object>, 'object'>
    | ShapeInput<ArrayPropertyMetadataInput<T, object>, 'array'>;

/**
 * What a oneOf property says about itself: its label, its shapes, and every other value that differs from its default.
 */
export type OneOfPropertyMetadataInput<T> = BasePropertyMetadataInput<T, unknown> & {
    /**
     * Picks the shape of the value from the entity, like `shape: transport => transport.kind`, so the value is that
     * shape as it is. Without it the value is zibri's `{ shape, value }`, and the form asks for the shape first.
     */
    shape?: (entity: Partial<T>) => string | undefined,
    /**
     * What the value can be, by name.
     */
    shapes: Record<string, OneOfShapeMetadataInput<T>>,
    /**
     * The label of the select of the shape, else the displayName of the property.
     */
    shapeDisplayName?: PropertyText,
    /**
     * The labels of the shapes in the select, by their names, like `{ sftp: 'SFTP' }`. A shape without one shows its
     * name.
     */
    shapeLabels?: EnumLabels
};

/**
 * What says which shapes a value can be: a oneOf property, or the items of an array of zibri's `{ shape, value }`,
 * which have no `shape` of the entity.
 */
export type OneOfShapes<T> = Pick<OneOfPropertyMetadata<T>, 'shapes'> & Partial<Pick<OneOfPropertyMetadata<T>, 'shape'>>;