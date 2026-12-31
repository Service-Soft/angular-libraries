import { ArrayPropertyDefinition } from './array-property-definition.model';
import { BooleanPropertyDefinition } from './boolean-property-definition.model';
import { CustomPropertyDefinition } from './custom-property-definition.model';
import { DatePropertyDefinition } from './date-property-definition.model';
import { DateRangePropertyDefinition } from './date-range-property-definition.model';
import { FilePropertyDefinition } from './file-property-definition.model';
import { ManyToManyPropertyDefinition } from './many-to-many-property-definition.model';
import { NumberPropertyDefinition } from './number-property-definition.model';
import { ObjectPropertyDefinition } from './object-property-definition.model';
import { OneOfPropertyDefinition } from './one-of-property-definition.model';
import { OneToManyPropertyDefinition } from './one-to-many-property-definition.model';
import { StringPropertyDefinition } from './string-property-definition.model';
import { ToOnePropertyDefinition } from './to-one-property-definition.model';

/**
 * What a property of an entity says about itself, by its `type`.
 */
export type PropertyDefinition = StringPropertyDefinition
    | NumberPropertyDefinition
    | BooleanPropertyDefinition
    | DatePropertyDefinition
    | DateRangePropertyDefinition
    | FilePropertyDefinition
    | ObjectPropertyDefinition
    | ArrayPropertyDefinition
    | OneOfPropertyDefinition
    | ToOnePropertyDefinition
    | OneToManyPropertyDefinition
    | ManyToManyPropertyDefinition
    | CustomPropertyDefinition;