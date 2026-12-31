import { ObjectArrayDisplayStyle as SharedObjectArrayDisplayStyle } from '@service-soft/entity-form-definitions';
import { ObjectArrayItemShape } from '@service-soft/entity-form-definitions/internal';

import { EntityClass } from './entity-class.type';
import { EntityMetadataMode } from './entity-metadata-mode.model';
import { PropertyText } from './property-text.type';

/**
 * How the objects of an array show: in a table, each added and edited in a dialog, or as rows of their fields, typed
 * into where they are, like the lines of a journal entry.
 */
export type ObjectArrayDisplayStyle = SharedObjectArrayDisplayStyle;

/**
 * What the objects of an array say about themselves, with every value set, like the positions of an invoice: they show
 * in a table, and are added and edited in a dialog with the fields of their class, or as rows of their fields.
 */
export type ObjectArrayItemMetadata = ObjectArrayItemShape<EntityMetadataMode>;

/**
 * What the objects of an array say about themselves: their class, and every other value that differs from its default.
 */
export type ObjectArrayItemMetadataInput<O> = {
    /**
     * The kind of the items.
     */
    type: 'object',
    /**
     * How they show: in a table by default, each added and edited in a dialog, or as rows of their fields, typed into
     * where they are, which suits objects of a few short fields that are entered one after the other. The callbacks of
     * the properties of a row get the values of the entity the array is in as their second argument.
     */
    displayStyle?: ObjectArrayDisplayStyle,
    /**
     * Whether a line separates the rows, for objects whose fields span several lines, which are hard to tell apart without.
     * False by default, for objects of one line each. On small screens, where the fields stack, one does either way.
     */
    divided?: boolean,
    /**
     * The class whose decorators describe the properties of the objects, in a function, like zibri's.
     */
    cls: () => EntityClass<O>,
    /**
     * The properties the table shows, by their keys, else every one the form displays.
     */
    columns?: (keyof O & string)[],
    /**
     * The button that adds an object, like 'Add position'.
     */
    addLabel?: PropertyText,
    /**
     * The heading of the dialog that adds an object.
     */
    addTitle?: PropertyText,
    /**
     * The heading of the dialog that edits an object.
     */
    editTitle?: PropertyText
};