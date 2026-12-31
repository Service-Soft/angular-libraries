import { JournalEntryDetailsModel } from 'zibri-contract';

/**
 * What the dialog of what an entry means for the VAT gets.
 */
export type VatRecordsDialogData = {
    /**
     * The entry with its lines.
     */
    details: JournalEntryDetailsModel,
    /**
     * The currency of the books.
     */
    currency: string,
    /**
     * Why it is asked, the message of the question.
     */
    message: string
};