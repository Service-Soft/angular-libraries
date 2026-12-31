import { ArraySummaryItem as SharedArraySummaryItem } from '@service-soft/entity-form-definitions';
import { ArrayItemShape, ArrayPropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadataInput } from './base-property-metadata.model';
import { NumberArrayItemMetadataInput, StringArrayItemMetadataInput } from './chips-array-item-metadata.model';
import { DateArrayItemMetadataInput } from './date-array-item-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';
import { NumberBound } from './number-property-metadata.model';
import { ObjectArrayItemMetadata, ObjectArrayItemMetadataInput } from './object-array-item-metadata.model';
import { OneOfArrayItemMetadataInput } from './one-of-array-item-metadata.model';

/**
 * A value the summary of an array shows below its items, like the sum of their amounts.
 */
export type ArraySummaryItem = SharedArraySummaryItem;

/**
 * What the items of an array say about themselves, by their `type`, with every value set.
 */
export type ArrayItemMetadata<T> = ArrayItemShape<T, EntityMetadataMode>;

/**
 * What the items of an array say about themselves, by their `type`: every value that differs from its default.
 */
export type ArrayItemMetadataInput<T, O> = StringArrayItemMetadataInput<T>
    | NumberArrayItemMetadataInput
    | DateArrayItemMetadataInput<T>
    | ObjectArrayItemMetadataInput<O>
    | OneOfArrayItemMetadataInput;

/**
 * What an array property says about itself, with every value set.
 */
export type ArrayPropertyMetadata<T> = ArrayPropertyShape<T, EntityMetadataMode>;

/**
 * What an array of objects that show as rows of their fields says about itself, with every value set.
 */
export type RowsArrayPropertyMetadata<T> = ArrayPropertyMetadata<T> & {
    /**
     * What its objects are, with displayStyle 'rows'.
     */
    items: ObjectArrayItemMetadata & {
        /**
         * Shows them as rows.
         */
        displayStyle: 'rows'
    }
};

/**
 * What an array property says about itself, like zibri's: its label, its items, and every other value that differs
 * from its default.
 */
export type ArrayPropertyMetadataInput<T, O> = BasePropertyMetadataInput<T, unknown[]> & {
    /**
     * What its items are, by their `type`: strings and numbers show as chips, strings with displayStyle 'textarea' as
     * fields of several lines, dates and date ranges in a table with the inputs that add one, objects in a table with a
     * dialog of their fields, or with displayStyle 'rows' as rows of their fields.
     */
    items: ArrayItemMetadataInput<T, O>,
    /**
     * Whether an item may be in the array more than once, compared by its value. False by default.
     */
    allowDuplicates?: boolean,
    /**
     * The fewest items the array needs, like the two lines of a journal entry, or a function of the entity that resolves
     * them in the injection context of the field: the field doesn't remove one below it, and rows of objects start with
     * as many empty ones. A required array needs one at least.
     */
    minItems?: NumberBound<T>,
    /**
     * The most items the array may have, or a function of the entity that resolves them in the injection context of the
     * field, like one per bank account there is: the field adds none beyond it.
     */
    maxItems?: NumberBound<T>,
    /**
     * What shows below the items, resolved from the values of the form, like the sums of their amounts:
     * `summary: entry => [{ label: 'Total', value: formatTotal(entry.lines) }]`.
     */
    summary?: (entity: Partial<T>, parent?: object) => ArraySummaryItem[]
};