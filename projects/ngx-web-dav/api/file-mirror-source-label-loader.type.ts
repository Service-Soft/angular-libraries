/**
 * Loads what a mirrored file is of, by the id of its source, like 'Invoice 2026-041' for an invoice: called once per file
 * in conflict that shows, in the injection context of the view, so it can inject the service it loads with.
 */
export type FileMirrorSourceLabelLoader = (sourceId: string) => Promise<string>;