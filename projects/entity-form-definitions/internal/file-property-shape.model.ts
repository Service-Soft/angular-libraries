import { FileSize } from '@service-soft/entity-form-definitions';

import { BasePropertyShape } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { FileOf } from './definition-slot.type';

/**
 * What a file property says about itself, with every value set.
 */
export type FilePropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, FileOf<M>, M> & {
    /**
     * The type of the property.
     */
    type: 'file',
    /**
     * The types of files it takes, like the native accept: mime types like 'application/pdf', groups like 'image/*' and
     * extensions like '.pfx', or 'all' for any. The allowedMimeTypes of a file property of zibri are sent as them.
     */
    allowedFileTypes: string[] | 'all',
    /**
     * The largest size of the file, like '10mb', undefined for any size.
     */
    maxSize: FileSize | undefined
};