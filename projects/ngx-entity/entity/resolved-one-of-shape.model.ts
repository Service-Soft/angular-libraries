import { OneOfShapeMetadata } from './one-of-property-metadata.model';

/**
 * The shape a value of a oneOf property is, with the value as that shape.
 */
export type ResolvedOneOfShape<T> = {
    /**
     * The name of the shape, like 'sftp'.
     */
    name: string,
    /**
     * What the shape says about itself.
     */
    metadata: OneOfShapeMetadata<T>,
    /**
     * The value as the shape: the value of the property itself when the entity picks its shape, else the value of
     * zibri's `{ shape, value }`.
     */
    value: unknown
};