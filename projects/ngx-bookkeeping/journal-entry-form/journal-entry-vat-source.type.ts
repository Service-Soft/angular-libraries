/**
 * Where the form of an entry takes its VAT from: its lines, or the records the user describes, for what the lines don't
 * say or say otherwise. `FIXED_LINES` changes the lines so that they say it, and becomes `LINES` right away.
 */
export type JournalEntryVatSource = 'LINES' | 'RECORDS' | 'FIXED_LINES';