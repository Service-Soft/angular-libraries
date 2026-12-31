import { BasePropertyDefinition } from './base-property-definition.model';
import { FileSize } from './file-size.type';

/**
 * What a file property says about itself, with every value set. A definition holds no file, so its default can only be
 * a reference.
 */
export type FilePropertyDefinition = BasePropertyDefinition<never> & {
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