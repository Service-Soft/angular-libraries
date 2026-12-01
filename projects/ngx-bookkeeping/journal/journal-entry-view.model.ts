import { JournalLineView } from './journal-line-view.model';

/**
 * An entry as the journal shows it.
 */
export type JournalEntryView = {
    /**
     * The id of the entry.
     */
    id: string,
    /**
     * Its number in its fiscal year.
     */
    sequence: number,
    /**
     * What the entry is called by its number, like 'Entry 12'.
     */
    title: string,
    /**
     * What was booked.
     */
    text: string,
    /**
     * The day it is booked on, formatted.
     */
    postingDate: string,
    /**
     * The day it is booked on, as an ISO string for the datetime of its time element.
     */
    postingDateIso: string,
    /**
     * The day of its document, formatted.
     */
    documentDate: string,
    /**
     * The number of its document, or undefined for none.
     */
    documentReference: string | undefined,
    /**
     * The badge of a reversal, which says which entry it reverses, or undefined for an entry that reverses none.
     */
    reversal: string | undefined,
    /**
     * The badge of an entry that was reversed, which says by which entry when that is on the page, or undefined for one
     * that wasn't.
     */
    reversedBy: string | undefined,
    /**
     * Whether it can be reversed: it is no reversal, and was not reversed.
     */
    canReverse: boolean,
    /**
     * What screen readers call the button that reverses it.
     */
    reverseLabel: string,
    /**
     * What screen readers call the table of its lines.
     */
    linesLabel: string,
    /**
     * Its lines.
     */
    lines: JournalLineView[]
};
