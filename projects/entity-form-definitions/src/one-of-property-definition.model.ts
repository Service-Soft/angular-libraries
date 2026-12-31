import { ArrayPropertyDefinition } from './array-property-definition.model';
import { BasePropertyDefinition } from './base-property-definition.model';
import { BooleanPropertyDefinition } from './boolean-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { DatePropertyDefinition } from './date-property-definition.model';
import { DateRangePropertyDefinition } from './date-range-property-definition.model';
import { EnumLabels } from './enum-labels.type';
import { NumberPropertyDefinition } from './number-property-definition.model';
import { ObjectPropertyDefinition } from './object-property-definition.model';
import { StringPropertyDefinition } from './string-property-definition.model';

/**
 * What one of the shapes of a oneOf property says about itself: a property of its kind, whose field shows while the
 * value is that shape.
 */
export type OneOfShapeDefinition = StringPropertyDefinition
    | NumberPropertyDefinition
    | BooleanPropertyDefinition
    | DatePropertyDefinition
    | DateRangePropertyDefinition
    | ObjectPropertyDefinition
    | ArrayPropertyDefinition;

/**
 * What a property whose value is one of several named shapes says about itself, with every value set, like the
 * settings of a transport, which are those of S3 or of SFTP.
 */
export type OneOfPropertyDefinition = BasePropertyDefinition<unknown> & {
    /**
     * The kind of the property.
     */
    type: 'oneOf',
    /**
     * The reference to the callback that picks the shape of the value from the entity, so the value is that shape as
     * it is. Without one the value is zibri's `{ shape, value }`, and the form asks for the shape first.
     */
    shape: CallbackReference | undefined,
    /**
     * What the value can be, by name.
     */
    shapes: Record<string, OneOfShapeDefinition>,
    /**
     * The label of the select of the shape, or the reference to the callback that resolves it, else the displayName of
     * the property.
     */
    shapeDisplayName: string | CallbackReference | undefined,
    /**
     * The labels of the shapes in the select, by their names. A shape without one shows its name.
     */
    shapeLabels: EnumLabels
};