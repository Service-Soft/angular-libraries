/**
 * Why an entry takes VAT back: the price was reduced or the sale or purchase was cancelled, or it will not be paid,
 * which a return states apart.
 */
export type JournalEntryVatReason = 'CHANGED' | 'UNPAID';