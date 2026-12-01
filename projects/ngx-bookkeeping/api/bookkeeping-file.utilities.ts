import { BookkeepingFile } from './bookkeeping-file.model';

// `filename*=UTF-8''<encoded>` of RFC 6266 first, which holds names beyond ASCII, then the plain `filename="<name>"`.
const ENCODED_FILE_NAME: RegExp = /filename\*\s*=\s*UTF-8''([^;]+)/i;
const FILE_NAME: RegExp = /filename\s*=\s*"?([^";]+)"?/i;

/**
 * The files of the api, like the pdf of a report: their names, and saving them in the browser.
 */
export abstract class BookkeepingFileUtilities {
    /**
     * Saves a file in the browser, like a download.
     * @param file - The file, with the name to save it under.
     */
    static save(file: BookkeepingFile): void {
        const url: string = URL.createObjectURL(file.content);
        const link: HTMLAnchorElement = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(url);
    }

    /**
     * Finds the name of a file in the content disposition header the api answers it with.
     * @param contentDisposition - The header, like `attachment; filename="balance-sheet-2026.pdf"`, or null without one.
     * @returns The name, or undefined when the header names none.
     */
    static findFileName(contentDisposition: string | null): string | undefined {
        if (contentDisposition == undefined) {
            return undefined;
        }
        const encoded: string | undefined = ENCODED_FILE_NAME.exec(contentDisposition)?.[1];
        if (encoded != undefined) {
            return decodeURIComponent(encoded.trim());
        }
        return FILE_NAME.exec(contentDisposition)?.[1]?.trim();
    }
}
