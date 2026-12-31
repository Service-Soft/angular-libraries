import { BookkeepingSourceDocument } from '@service-soft/ngx-bookkeeping/api';

import { JournalLineView } from './journal-line-view.model';
import { JournalReceiptView } from './journal-receipt-view.model';

/**
 * An entry as the journal shows it.
 */
export type JournalEntryView = {
    /**
     * The id of the entry.
     */
    id: string,
    /**
     * Its number in its fiscal year.
     */
    sequence: number,
    /**
     * What the entry is called by its number, like 'Entry 12'.
     */
    title: string,
    /**
     * What was booked.
     */
    text: string,
    /**
     * The day it is booked on, formatted.
     */
    postingDate: string,
    /**
     * The day it is booked on, as an ISO string for the datetime of its time element.
     */
    postingDateIso: string,
    /**
     * The day of its document, formatted.
     */
    documentDate: string,
    /**
     * The number of its document, or undefined for none.
     */
    documentReference: string | undefined,
    /**
     * Its badges: that of a reversal, which says which entry it reverses, and that of an entry that was reversed, which
     * says by which entry when that is on the page.
     */
    badges: string[],
    /**
     * Whether it can be reversed: it is no reversal, and was not reversed.
     */
    canReverse: boolean,
    /**
     * What screen readers call the button that reverses it.
     */
    reverseLabel: string,
    /**
     * What screen readers call the table of its lines.
     */
    linesLabel: string,
    /**
     * Its lines.
     */
    lines: JournalLineView[],
    /**
     * The document of what posted it, like the receipt of an expense, or undefined for none.
     */
    sourceDocument: BookkeepingSourceDocument | undefined,
    /**
     * Its receipts, undefined while the api keeps none of entries.
     */
    receipts: JournalReceiptView[] | undefined,
    /**
     * Whether receipts can be added: the api keeps them and the user may post. Also to an entry of a closed fiscal year,
     * as a document can come later.
     */
    canAddReceipts: boolean,
    /**
     * Whether it is of goods sold abroad that no receipt proves the delivery of yet, and the user can add one.
     */
    lacksDeliveryProof: boolean,
    /**
     * Whether the row of its documents shows: it has one, or one can be added.
     */
    showsReceipts: boolean,
    /**
     * What screen readers call the button that adds a receipt.
     */
    addReceiptLabel: string,
    /**
     * What screen readers call the button that adds the proof of a delivery.
     */
    addDeliveryProofLabel: string
};