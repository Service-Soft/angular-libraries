import { FileSize as SharedFileSize } from '@service-soft/entity-form-definitions';
/**
 * The size of a file like zibri writes it: a number and a unit, like '500kb' or '10mb'.
 */
export type FileSize = SharedFileSize;