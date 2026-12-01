import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityFile } from './entity-file.type';
import { FileSize } from './file-size.type';

/**
 * What a file property says about itself, with every value set.
 */
export type FilePropertyMetadata<T> = BasePropertyMetadata<T, EntityFile> & {
    /**
     * The type of the property.
     */
    type: 'file',
    /**
     * The mime types the file may have, like 'application/pdf' or 'image/*', or 'all' for any, like in zibri.
     */
    allowedMimeTypes: string[] | 'all',
    /**
     * The largest size of the file, like '10mb', undefined for any size.
     */
    maxSize: FileSize | undefined
};

/**
 * What a file property says about itself: the label, which files it takes, and every other value that differs from its
 * default. Like in zibri, which files it takes is always said, 'all' included.
 */
export type FilePropertyMetadataInput<T> = BasePropertyMetadataInput<T, EntityFile>
    & Pick<FilePropertyMetadata<T>, 'allowedMimeTypes'>
    & Partial<Pick<FilePropertyMetadata<T>, 'maxSize'>>;