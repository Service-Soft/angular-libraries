/**
 * When the VAT of a record of an entry counts, as the user says it: as the days of the entry say, on another day, or not
 * yet, as it waits for a payment.
 */
export type JournalEntryVatDue = 'ENTRY' | 'DAY' | 'PAYMENT';