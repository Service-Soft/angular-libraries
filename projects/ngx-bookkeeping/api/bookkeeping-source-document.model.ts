/**
 * The document of what posted an entry, like the receipt of an expense or the pdf of an invoice, as the journal offers
 * it for download.
 */
export type BookkeepingSourceDocument = {
    /**
     * What the document is called, the text of the button that downloads it, like 'Expense EO-2026-04'. The file is
     * named after it when the api names no file.
     */
    name: string,
    /**
     * The url a GET downloads the file from.
     */
    url: string
};