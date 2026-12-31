import { ArrayItemDefinition,
    ArrayPropertyDefinition,
    BooleanPropertyDefinition,
    CustomPropertyDefinition,
    DatePropertyDefinition,
    DateRangePropertyDefinition,
    FilePropertyDefinition,
    ManyToManyPropertyDefinition,
    NumberPropertyDefinition,
    ObjectPropertyDefinition,
    OneOfPropertyDefinition,
    OneOfShapeDefinition,
    OneToManyPropertyDefinition,
    PropertyDefinition,
    StringPropertyDefinition,
    ToOnePropertyDefinition } from '@service-soft/entity-form-definitions';
import { describe, expectTypeOf, test } from 'vitest';

import { ArrayItemShape } from './array-item-shape.model';
import { ArrayPropertyShape } from './array-property-shape.model';
import { BooleanPropertyShape } from './boolean-property-shape.model';
import { CustomPropertyShape } from './custom-property-shape.model';
import { DatePropertyShape } from './date-property-shape.model';
import { DateRangePropertyShape } from './date-range-property-shape.model';
import { SerializedMode } from './definition-mode.model';
import { FilePropertyShape } from './file-property-shape.model';
import { ManyToManyPropertyShape } from './many-to-many-property-shape.model';
import { NumberPropertyShape } from './number-property-shape.model';
import { ObjectPropertyShape } from './object-property-shape.model';
import { OneOfPropertyShape, OneOfShape } from './one-of-property-shape.model';
import { OneToManyPropertyShape } from './one-to-many-property-shape.model';
import { PropertyShape } from './property-shape.type';
import { StringPropertyShape } from './string-property-shape.model';
import { ToOnePropertyShape } from './to-one-property-shape.model';

// the definitions of the main entry are written out, so they read without the modes, and the shapes are what the
// libraries convert their metadata with. These keep them the same: a field added to one and not the other fails here.
describe('the serialized shapes are the definitions', () => {
    test('of every kind of property', () => {
        expectTypeOf<StringPropertyShape<object, SerializedMode>>().toEqualTypeOf<StringPropertyDefinition>();
        expectTypeOf<NumberPropertyShape<object, SerializedMode>>().toEqualTypeOf<NumberPropertyDefinition>();
        expectTypeOf<BooleanPropertyShape<object, SerializedMode>>().toEqualTypeOf<BooleanPropertyDefinition>();
        expectTypeOf<DatePropertyShape<object, SerializedMode>>().toEqualTypeOf<DatePropertyDefinition>();
        expectTypeOf<DateRangePropertyShape<object, SerializedMode>>().toEqualTypeOf<DateRangePropertyDefinition>();
        expectTypeOf<FilePropertyShape<object, SerializedMode>>().toEqualTypeOf<FilePropertyDefinition>();
        expectTypeOf<ObjectPropertyShape<object, SerializedMode>>().toEqualTypeOf<ObjectPropertyDefinition>();
        expectTypeOf<ArrayPropertyShape<object, SerializedMode>>().toEqualTypeOf<ArrayPropertyDefinition>();
        expectTypeOf<OneOfPropertyShape<object, SerializedMode>>().toEqualTypeOf<OneOfPropertyDefinition>();
        expectTypeOf<ToOnePropertyShape<object, SerializedMode>>().toEqualTypeOf<ToOnePropertyDefinition>();
        expectTypeOf<OneToManyPropertyShape<object, SerializedMode>>().toEqualTypeOf<OneToManyPropertyDefinition>();
        expectTypeOf<ManyToManyPropertyShape<object, SerializedMode>>().toEqualTypeOf<ManyToManyPropertyDefinition>();
        expectTypeOf<CustomPropertyShape<object, SerializedMode>>().toEqualTypeOf<CustomPropertyDefinition>();
    });

    test('of the items of an array', () => {
        expectTypeOf<ArrayItemShape<object, SerializedMode>>().toEqualTypeOf<ArrayItemDefinition>();
    });

    test('of the shapes of a oneOf', () => {
        expectTypeOf<OneOfShape<object, SerializedMode>>().toEqualTypeOf<OneOfShapeDefinition>();
    });

    test('of all of them', () => {
        expectTypeOf<PropertyShape<object, SerializedMode>>().toEqualTypeOf<PropertyDefinition>();
    });
});