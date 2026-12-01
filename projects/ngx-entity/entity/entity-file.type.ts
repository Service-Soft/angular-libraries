import { FileReference } from 'zibri-contract';

/**
 * The value of a file property: the FileReference the server answers for the file it keeps, or a File the user chose,
 * which the service uploads.
 */
export type EntityFile = FileReference | File;