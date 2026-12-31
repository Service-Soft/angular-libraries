import { JournalEntryLine } from './journal-entry-line.model';

/**
 * How the lines of an entry change so that they say what its VAT is for.
 */
export type JournalEntryVatFix = {
    /**
     * Whether the VAT is split off the revenue, added to it, or moved to another account.
     */
    kind: 'SPLIT' | 'ADD' | 'MOVE',
    /**
     * The lines once it is.
     */
    lines: JournalEntryLine[]
};