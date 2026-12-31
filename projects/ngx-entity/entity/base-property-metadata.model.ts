import { BasePropertyShape, PropertyDefault as PropertyDefaultShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * The value a new entity starts with: the value itself, or a function that creates it, like `() => new Date()`, which
 * runs in the injection context of the form, so it may inject what the app configures.
 */
export type PropertyDefault<V> = PropertyDefaultShape<V, EntityMetadataMode>;

/**
 * What every property says about itself, with every value set.
 */
export type BasePropertyMetadata<T, V> = BasePropertyShape<T, V, EntityMetadataMode>;

/**
 * What every property says about itself: the label, and every other value that differs from its default.
 */
export type BasePropertyMetadataInput<T, V> = Pick<BasePropertyMetadata<T, V>, 'displayName'>
    & Partial<Omit<BasePropertyMetadata<T, V>, 'displayName' | 'change'>>
    & {
        /**
         * The values the form changes as well once the user changed this property, or a value inside it like the one of a
         * row, like a total that follows its price, which the form merges into the values. It gets the values with the change
         * and those before it, which tell what changed inside of an object. Or a promise of them, like what the server reads from a file the
         * user chose, which the form merges into the values it has once it resolves, unless the property changed again
         * meanwhile. An error it rejects with goes to the ErrorHandler.
         */
        change?: (values: Partial<T>, previous: Partial<T>) => Partial<T> | Promise<Partial<T>>
    };