/**
 * A file of the api, like the pdf of an invoice a match names.
 */
export type BankFile = {
    /**
     * The name to save it under.
     */
    name: string,
    /**
     * What it holds.
     */
    content: Blob
};