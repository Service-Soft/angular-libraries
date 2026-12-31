import { ArrayPropertyShape } from './array-property-shape.model';
import { BooleanPropertyShape } from './boolean-property-shape.model';
import { CustomPropertyShape } from './custom-property-shape.model';
import { DatePropertyShape } from './date-property-shape.model';
import { DateRangePropertyShape } from './date-range-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { FilePropertyShape } from './file-property-shape.model';
import { ManyToManyPropertyShape } from './many-to-many-property-shape.model';
import { NumberPropertyShape } from './number-property-shape.model';
import { ObjectPropertyShape } from './object-property-shape.model';
import { OneOfPropertyShape } from './one-of-property-shape.model';
import { OneToManyPropertyShape } from './one-to-many-property-shape.model';
import { StringPropertyShape } from './string-property-shape.model';
import { ToOnePropertyShape } from './to-one-property-shape.model';

/**
 * What a property of an entity says about itself, by its `type`.
 */
export type PropertyShape<T, M extends DefinitionMode> = StringPropertyShape<T, M>
    | NumberPropertyShape<T, M>
    | BooleanPropertyShape<T, M>
    | DatePropertyShape<T, M>
    | DateRangePropertyShape<T, M>
    | FilePropertyShape<T, M>
    | ObjectPropertyShape<T, M>
    | ArrayPropertyShape<T, M>
    | OneOfPropertyShape<T, M>
    | ToOnePropertyShape<T, M>
    | OneToManyPropertyShape<T, M>
    | ManyToManyPropertyShape<T, M>
    | CustomPropertyShape<T, M>;