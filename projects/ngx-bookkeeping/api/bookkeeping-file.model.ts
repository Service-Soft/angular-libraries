/**
 * A file the api answered, like the pdf of a report or the export of a fiscal year, to save in the browser.
 */
export type BookkeepingFile = {
    /**
     * The name to save it under, the one the api gives it, like 'balance-sheet-2026.pdf'.
     */
    name: string,
    /**
     * What the file holds.
     */
    content: Blob
};
