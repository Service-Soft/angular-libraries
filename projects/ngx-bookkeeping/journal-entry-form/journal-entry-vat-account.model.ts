import { JournalEntryVatAccountRole } from './journal-entry-vat-account-role.model';

/**
 * An account a VAT record of an entry chooses from, by what it holds. An account that holds several is listed for each.
 */
export type JournalEntryVatAccount = JournalEntryVatAccountRole & {
    /**
     * The id of the account.
     */
    accountId: string,
    /**
     * Whether VAT that waits for a payment may be booked on it: it is for that, or the posting rules name no account for
     * that at its rate.
     */
    mayWait: boolean
};
