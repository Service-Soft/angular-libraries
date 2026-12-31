import { OneOfArrayItemShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';
import { EnumLabels } from './enum-labels.type';
import { OneOfShapeMetadataInput } from './one-of-property-metadata.model';
import { PropertyText } from './property-text.type';

/**
 * What the items of an array of zibri's `{ shape, value }` say about themselves, with every value set: they show in a
 * table, and are added and edited in a dialog that asks for the shape before the field of the value.
 */
export type OneOfArrayItemMetadata = OneOfArrayItemShape<EntityMetadataMode>;

/**
 * What the items of an array of zibri's `{ shape, value }` say about themselves: their shapes, and every other value
 * that differs from its default.
 */
export type OneOfArrayItemMetadataInput = {
    /**
     * The kind of the items.
     */
    type: 'oneOf',
    /**
     * What an item can be, by name, each what a property of its kind takes. The callbacks of a shape get the item.
     */
    shapes: Record<string, OneOfShapeMetadataInput<object>>,
    /**
     * The label of the select of the shape, and the header of its column.
     */
    shapeDisplayName?: string,
    /**
     * The labels of the shapes, by their names, like `{ sftp: 'SFTP' }`. A shape without one shows its name.
     */
    shapeLabels?: EnumLabels,
    /**
     * The button that adds an item, like 'Add contact'.
     */
    addLabel?: PropertyText,
    /**
     * The heading of the dialog that adds an item.
     */
    addTitle?: PropertyText,
    /**
     * The heading of the dialog that edits an item.
     */
    editTitle?: PropertyText
};