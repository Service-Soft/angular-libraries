import { EnumLabels } from '@service-soft/entity-form-definitions';

import { ArrayPropertyShape } from './array-property-shape.model';
import { BasePropertyShape, PropertyText } from './base-property-shape.model';
import { BooleanPropertyShape } from './boolean-property-shape.model';
import { DatePropertyShape } from './date-property-shape.model';
import { DateRangePropertyShape } from './date-range-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';
import { NumberPropertyShape } from './number-property-shape.model';
import { ObjectPropertyShape } from './object-property-shape.model';
import { StringPropertyShape } from './string-property-shape.model';

/**
 * What one of the shapes of a oneOf property says about itself: a property of its kind, whose field shows while the
 * value is that shape.
 */
export type OneOfShape<T, M extends DefinitionMode> = StringPropertyShape<T, M>
    | NumberPropertyShape<T, M>
    | BooleanPropertyShape<T, M>
    | DatePropertyShape<T, M>
    | DateRangePropertyShape<T, M>
    | ObjectPropertyShape<T, M>
    | ArrayPropertyShape<T, M>;

/**
 * What a property whose value is one of several named shapes says about itself, with every value set, like the
 * settings of a transport, which are those of S3 or of SFTP.
 */
export type OneOfPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, unknown, M> & {
    /**
     * The kind of the property.
     */
    type: 'oneOf',
    /**
     * Picks the shape of the value from the entity, like `shape: transport => transport.kind`, so the value is that
     * shape as it is. Without it the value is zibri's `{ shape, value }`, and the form asks for the shape first.
     */
    shape: CallbackSlot<M, (entity: Partial<T>, parent?: object) => string | undefined> | undefined,
    /**
     * What the value can be, by name.
     */
    shapes: Record<string, OneOfShape<T, M>>,
    /**
     * The label of the select of the shape, else the displayName of the property.
     */
    shapeDisplayName: PropertyText<M> | undefined,
    /**
     * The labels of the shapes in the select, by their names. A shape without one shows its name.
     */
    shapeLabels: EnumLabels
};