import { VatPurchaseAccountKindModel } from 'zibri-contract';

import { JournalEntryVatRecord } from './journal-entry-vat-record.model';

/**
 * What keeps the lines of an entry from saying what its VAT is for: revenue, or what a customer pays less or never, without
 * its VAT, on accounts of the same rates, VAT that isn't that of the amounts beside it, VAT on the account of what is owed
 * while it still waits for a payment, or the other way round, where `accountId` is the account it belongs on, money a
 * customer paid, whose VAT another entry booked, input tax of VAT the company owes itself without that VAT, or anything else.
 */
export type JournalEntryVatObstacle
    = { kind: 'REVENUE_WITHOUT_VAT', accountIds: string[], rates: number[] }
        | { kind: 'OTHER_AMOUNT', accountId: string, rate: number, tax: number, expected: number }
        | { kind: 'STILL_WAITS' | 'IS_OWED', accountId: string, bookedOn: string }
        | { kind: 'CUSTOMER_PAYMENT' }
        | { kind: 'NOT_OWED', accountId: string }
        | { kind: 'UNCLEAR' };

/**
 * What the lines of an entry say about its VAT.
 */
export type JournalEntryVatReading = {
    /**
     * What the entry means for the VAT, as far as the lines say it.
     */
    records: JournalEntryVatRecord[],
    /**
     * What keeps the lines from saying it, undefined for lines that leave only one answer.
     */
    obstacle?: JournalEntryVatObstacle,
    /**
     * Whether no account says why VAT is taken back.
     */
    isReasonOpen: boolean,
    /**
     * What may have been bought, where an account holds the VAT of several, to choose from. None where nothing is open.
     */
    purchaseKinds: VatPurchaseAccountKindModel[]
};