import { ArrayItemDefinition } from './array-item-definition.model';
import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';

/**
 * What an array property says about itself, with every value set.
 */
export type ArrayPropertyDefinition = BasePropertyDefinition<unknown[]> & {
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
     * The fewest items the array needs, like the two lines of a journal entry, or the reference to the callback that
     * resolves them from the entity. A required array needs one at least.
     */
    minItems: number | CallbackReference | undefined,
    /**
     * The most items the array may have, or the reference to the callback that resolves them from the entity.
     */
    maxItems: number | CallbackReference | undefined,
    /**
     * The reference to the callback that resolves what shows below the items from the values of the form, like the sums
     * of their amounts.
     */
    summary: CallbackReference | undefined,
    /**
     * What its items are.
     */
    items: ArrayItemDefinition
};