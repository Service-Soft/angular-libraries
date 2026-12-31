import { type JournalEntryVatAccount } from './journal-entry-vat-account.model';
import { type JournalEntryVatBooks } from './journal-entry-vat-books.model';

/**
 * What a form with the VAT records of an entry holds for them, beside the records.
 */
export type JournalEntryVatContext = {
    /**
     * The currency of the amounts, the one of the books.
     */
    currency?: string,
    /**
     * The accounts the posting rules name for VAT, of which a record chooses one that fits what it says. Every account of
     * the books while undefined.
     */
    vatAccounts?: JournalEntryVatAccount[],
    /**
     * What the books say about the VAT: the accounts of what was bought, what may be sold without VAT, what a return states
     * apart, and since when the company charges VAT, which decide what a record asks about.
     */
    vatBooks?: Pick<JournalEntryVatBooks, 'purchaseAccounts' | 'unchargedKinds' | 'statedKinds' | 'methods'>
};