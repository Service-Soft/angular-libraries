import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingJournalLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

/**
 * The reversal of an entry, as the form of the journal asks for it: the day it is booked on, today at first, and why
 * the entry is reversed, the text of the reversal. Only used by the journal.
 */
export class JournalEntryReversal {
    /**
     * The day the reversal is booked on, today at first.
     */
    @Property.date({
        displayName: () => getLabels().reversalPostingDate,
        description: () => getLabels().reversalPostingDateHint,
        default: () => new Date(),
        defaultWidths: [12, 12, 12]
    })
    postingDate!: Date;

    /**
     * Why the entry is reversed, the text of the reversal.
     */
    @Property.string({
        displayName: () => getLabels().reversalReason,
        description: () => getLabels().reversalReasonHint,
        defaultWidths: [12, 12, 12]
    })
    text!: string;
}

/**
 * Gets the texts of the journal, as a text of the form runs in its injection context.
 * @returns The texts of the journal.
 */
function getLabels(): BookkeepingJournalLabels {
    return inject(BOOKKEEPING_CONFIG).labels.journal;
}