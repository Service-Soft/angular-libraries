import { VatAccountQuestionModel } from 'zibri-contract';

import { JournalEntryVatTrade } from './journal-entry-vat-trade.model';

/**
 * What an entry buys or sells that its VAT says nothing about.
 */
export type JournalEntryVatOpenTrade = JournalEntryVatTrade & {
    /**
     * What the api asks about it.
     */
    question: VatAccountQuestionModel
};
