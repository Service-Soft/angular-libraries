import { EntityOptionsLoader } from '@service-soft/ngx-entity/entity';

/**
 * What the options of a field are loaded with: the loader, and the values it depends on, which load them again once
 * they change.
 */
export type LoadedOptionsParams<T, X> = {
    /**
     * The loader of the property.
     */
    load: EntityOptionsLoader<T, X>,
    /**
     * The values of loadOptionsDependsOn, in its order.
     */
    dependencies: unknown[]
};