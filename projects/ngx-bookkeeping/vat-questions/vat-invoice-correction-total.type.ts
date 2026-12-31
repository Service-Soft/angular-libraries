/**
 * What the customer pays by an invoice in place of one that states its VAT wrongly: the same total as before, or another
 * one, as the VAT comes on top of the prices or is taken off them.
 */
export type VatInvoiceCorrectionTotal = 'KEPT' | 'CHANGED';
