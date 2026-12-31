import { Type } from '@angular/core';
import { CustomPropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * Loads the component of a field, like `async () => (await import('./color-field.component')).ColorFieldComponent`.
 */
export type CustomFieldLoader = () => Promise<Type<unknown>>;

/**
 * What a property with a field of its own says about itself, with every value set.
 */
export type CustomPropertyMetadata<T> = CustomPropertyShape<T, EntityMetadataMode>;

/**
 * What a property with a field of its own says about itself: its label, the component of its field, and every other
 * value that differs from its default.
 */
export type CustomPropertyMetadataInput<T, V> = BasePropertyMetadataInput<T, V> & {
    /**
     * Loads the component of its field, with an import(), so only the forms that show it load it.
     */
    component: CustomFieldLoader,
    /**
     * Whatever else the component needs, which it reads from the metadata of its property.
     */
    data?: unknown,
    /**
     * Whether two values are the same, which decides whether the user changed the value. By value by default. The
     * values are unknown, as the server or another field may give one of another shape.
     */
    isEqual?: (a: unknown, b: unknown) => boolean
};