import { FilePropertyShape } from '@service-soft/entity-form-definitions/internal';

import { BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityFile } from './entity-file.type';
import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * What a file property says about itself, with every value set.
 */
export type FilePropertyMetadata<T> = FilePropertyShape<T, EntityMetadataMode>;

/**
 * What a file property says about itself: the label, which files it takes, and every other value that differs from its
 * default. Like in zibri, which files it takes is always said, 'all' included.
 */
export type FilePropertyMetadataInput<T> = BasePropertyMetadataInput<T, EntityFile>
    & Pick<FilePropertyMetadata<T>, 'allowedFileTypes'>
    & Partial<Pick<FilePropertyMetadata<T>, 'maxSize'>>;