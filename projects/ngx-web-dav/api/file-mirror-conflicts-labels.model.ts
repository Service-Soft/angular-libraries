import { MirroredFileConflict } from 'zibri-contract';

/**
 * The texts of the mirrored files in conflict, to translate them.
 */
export type FileMirrorConflictsLabels = {
    /**
     * The heading of the view.
     */
    conflicts: string,
    /**
     * What screen readers read while the conflicts load.
     */
    loading: string,
    /**
     * What the view says when the conflicts couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * What the view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string,
    /**
     * What the view says when no file is in conflict.
     */
    noConflicts: string,
    /**
     * The name of the pages of the conflicts, for screen readers.
     */
    pages: string,
    /**
     * Where a file is mirrored to.
     */
    path: string,
    /**
     * Where a file is now, when somebody moved it.
     */
    currentPath: string,
    /**
     * Why a file was not written.
     */
    conflict: string,
    /**
     * Each conflict in words.
     */
    conflictKinds: Record<MirroredFileConflict, string>,
    /**
     * When the conflict was found.
     */
    conflictAt: string,
    /**
     * What the file is of, like an invoice.
     */
    source: string,
    /**
     * The button that overwrites a file with the last version mirrored.
     */
    overwrite: string,
    /**
     * The button that stops mirroring a file.
     */
    stopMirroring: string,
    /**
     * The button that closes a question without doing anything.
     */
    cancel: string,
    /**
     * The question before a file is overwritten, from its path.
     */
    overwriteQuestion: (path: string) => string,
    /**
     * What overwriting a file does.
     */
    overwriteWarning: string,
    /**
     * The question before a file is no longer mirrored, from its path.
     */
    stopMirroringQuestion: (path: string) => string,
    /**
     * What no longer mirroring a file does.
     */
    stopMirroringWarning: string,
    /**
     * What screen readers hear once a file was overwritten, from its path.
     */
    overwritten: (path: string) => string,
    /**
     * What screen readers hear once a file is no longer mirrored, from its path.
     */
    stoppedMirroring: (path: string) => string
};
