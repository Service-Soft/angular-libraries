import { MirroredFileModel } from 'zibri-contract';

/**
 * A mirrored file in conflict as it shows in the list.
 */
export type FileMirrorConflictRow = {
    /**
     * The mirrored file.
     */
    file: MirroredFileModel,
    /**
     * The name of the file, the last segment of its path, which heads it.
     */
    name: string,
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * The conflict in words.
     */
    conflict: string,
    /**
     * Where the file is now, when somebody moved it, or undefined while it is where it was mirrored to.
     */
    currentPath: string | undefined,
    /**
     * When the conflict was found, as it shows.
     */
    conflictAt: string,
    /**
     * When the conflict was found, as an ISO string for the time element.
     */
    conflictAtIso: string,
    /**
     * What the file is of, like an invoice and its id.
     */
    source: string
};