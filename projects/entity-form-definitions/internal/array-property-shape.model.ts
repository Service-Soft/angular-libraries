import { ArraySummaryItem } from '@service-soft/entity-form-definitions';

import { ArrayItemShape } from './array-item-shape.model';
import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot } from './definition-slot.type';
import { NumberBound } from './number-bound.type';

/**
 * What an array property says about itself, with every value set.
 */
export type ArrayPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, unknown[], M> & {
    /**
     * The kind of the property.
     */
    type: 'array',
    /**
     * Whether an item may be in the array more than once, compared by its value. False by default, so the field shows
     * an error while an item is in it twice.
     */
    allowDuplicates: boolean,
    /**
     * The fewest items the array needs, like the two lines of a journal entry, or a function of the entity that resolves
     * them. A required array needs one at least.
     */
    minItems: NumberBound<T, M> | undefined,
    /**
     * The most items the array may have, or a function of the entity that resolves them, like one per account there is.
     */
    maxItems: NumberBound<T, M> | undefined,
    /**
     * What shows below the items, resolved from the values of the form, like the sums of their amounts.
     */
    summary: CallbackSlot<M, (entity: Partial<T>, parent?: object) => ArraySummaryItem[]> | undefined,
    /**
     * What its items are.
     */
    items: ArrayItemShape<T, M>
};