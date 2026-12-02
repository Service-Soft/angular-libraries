/**
 * A file of a request made offline, as it is kept in IndexedDB. Internal to the OfflineFilesService.
 */
export type OfflineFile = {
    /**
     * The bytes of the file.
     */
    bytes: ArrayBuffer,
    /**
     * The mime type of the file.
     */
    type: string
};