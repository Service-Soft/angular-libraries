import { OneOfPropertyMetadata, ResolvedOneOfShape } from '@service-soft/ngx-entity/entity';

/**
 * A oneOf property of the values of a form, with the shape its value is.
 */
export type EntityFormOneOf = {
    /**
     * The path of its value, like 'transport.settings'.
     */
    path: string,
    /**
     * What the property says about itself.
     */
    metadata: OneOfPropertyMetadata<object>,
    /**
     * The shape its value is, undefined while it is none of them.
     */
    shape: ResolvedOneOfShape<object> | undefined
};