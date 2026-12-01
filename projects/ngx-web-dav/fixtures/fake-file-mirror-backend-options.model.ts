import { MirroredFileModel } from 'zibri-contract';

/**
 * How a FakeFileMirrorBackend answers.
 */
export type FakeFileMirrorBackendOptions = {
    /**
     * The url it has the routes at, FILE_MIRROR_BASE_URL by default.
     */
    baseUrl?: string,
    /**
     * The mirrored files in conflict it starts with, MIRRORED_FILE_CONFLICTS by default.
     */
    conflicts?: MirroredFileModel[],
    /**
     * The paths the Nextcloud holds nothing at, whose link is refused with 404. SHARED_FOLDER_PATH and every other
     * path hold something by default.
     */
    emptyPaths?: string[],
    /**
     * Whether the WebDAV servers can't be reached, so that resolving a conflict and every request of a share link is
     * refused with 503, like the api answers it.
     */
    serverDown?: boolean,
    /**
     * Whether it answers every request with 503, like an api that is down.
     */
    unavailable?: boolean
};
