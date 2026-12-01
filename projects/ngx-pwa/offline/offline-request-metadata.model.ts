/**
 * What the OfflineService needs to know about a request to keep it while the user is offline. Only requests that have
 * it in their context are kept, see OFFLINE_REQUEST_METADATA.
 */
export type OfflineRequestMetadata = {
    /**
     * The type of the entity the request changes, like 'todo'. The changes of a type are applied to its entities by
     * applyOfflineData.
     */
    type: string,
    /**
     * The property that holds the id of the entity. Defaults to 'id'.
     */
    idKey?: string,
    /**
     * What the user sees of the request in the sync dialog, like 'New todo: Buy milk'. Defaults to its url.
     */
    displayValue?: string,
    /**
     * The values of a request with a multipart body, as json, like a file by its name, type and size: what it is
     * answered with offline, and what applyOfflineData applies. Without it, the texts of its fields.
     */
    body?: unknown
};