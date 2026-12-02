/**
 * A field of a multipart body kept offline: its text, or a file, whose bytes are kept in IndexedDB under its key.
 */
export type CachedFormDataEntry = {
    /**
     * The name of the field.
     */
    name: string,
    /**
     * The text of the field, undefined for a file.
     */
    value?: string,
    /**
     * The file of the field, undefined for a text.
     */
    file?: {
        /**
         * What its bytes are kept under.
         */
        key: string,
        /**
         * The name of the file, like 'receipt.pdf'.
         */
        name: string,
        /**
         * The mime type of the file.
         */
        type: string
    }
};