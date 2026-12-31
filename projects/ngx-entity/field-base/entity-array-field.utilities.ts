import { Injector } from '@angular/core';
import { ArrayPropertyMetadata, EntityUtilities } from '@service-soft/ngx-entity/entity';

import { EntityArrayFieldConfig } from './entity-array-field-config.model';

/**
 * What the fields of arrays share.
 */
export abstract class EntityArrayFieldUtilities {
    /**
     * Resolves the error of the number of items of an array: fewer than its minItems, or more than its maxItems.
     * @param metadata - What the array says about itself.
     * @param count - The number of its items.
     * @param labels - The texts of the fields of arrays.
     * @param entity - The values of the form, which a function of minItems or maxItems gets.
     * @param injector - The injector of the field, which a function that injects needs.
     * @param parent - The values of the entity an array is in, for a property of one of its objects that show as rows.
     * @returns The error, or undefined while the number fits.
     */
    static resolveCountError<T>(
        metadata: ArrayPropertyMetadata<T>,
        count: number,
        labels: EntityArrayFieldConfig,
        entity: Partial<T>,
        injector: Injector,
        parent?: object
    ): string | undefined {
        const minItems: number | undefined = EntityUtilities.resolveNumberBound(metadata.minItems, entity, injector, parent);
        if (minItems != undefined && count < minItems) {
            return labels.minItemsError(minItems);
        }
        const maxItems: number | undefined = EntityUtilities.resolveNumberBound(metadata.maxItems, entity, injector, parent);
        return maxItems != undefined && count > maxItems ? labels.maxItemsError(maxItems) : undefined;
    }
}