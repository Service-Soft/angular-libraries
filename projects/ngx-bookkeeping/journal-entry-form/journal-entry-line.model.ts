import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingEntryFormLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { Property, ValidateCustom } from '@service-soft/ngx-entity/entity';

import { type JournalEntry } from './journal-entry.entity';

/**
 * A line of a JournalEntry, as the user types it: an open account, and an amount on exactly one of its sides, in
 * steps of the minor unit of the currency of the entry, like 0.01 for EUR.
 */
@ValidateCustom<JournalEntryLine>(line => {
    // a form runs it in its injection context, once every field of the entry is valid.
    const labels: BookkeepingEntryFormLabels = inject(BOOKKEEPING_CONFIG).labels.entryForm;
    if (line.debit == undefined && line.credit == undefined) {
        return [{ property: 'debit', code: 'amountMissing', message: labels.amountMissing }];
    }
    return line.debit != undefined && line.credit != undefined
        ? [{ property: 'debit', code: 'amountTwice', message: labels.amountTwice }]
        : [];
})
export class JournalEntryLine {
    /**
     * The id of the account, undefined until one is chosen.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.common.account,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        // the open accounts, and the one of the line, also when it was closed since
        loadOptions: async line => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            line.accountId
        ),
        defaultWidths: [6, 6, 12]
    })
    accountId?: string;

    /**
     * The amount on the debit side, undefined while there is none.
     */
    @Property.number({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.common.debit,
        required: false,
        min: (_line, entry?: Partial<JournalEntry>) => BookkeepingAmountUtilities.resolveMinorUnit(entry?.currency),
        step: (_line, entry?: Partial<JournalEntry>) => BookkeepingAmountUtilities.resolveMinorUnit(entry?.currency),
        defaultWidths: [3, 3, 12]
    })
    debit?: number;

    /**
     * The amount on the credit side, undefined while there is none.
     */
    @Property.number({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.common.credit,
        required: false,
        min: (_line, entry?: Partial<JournalEntry>) => BookkeepingAmountUtilities.resolveMinorUnit(entry?.currency),
        step: (_line, entry?: Partial<JournalEntry>) => BookkeepingAmountUtilities.resolveMinorUnit(entry?.currency),
        defaultWidths: [3, 3, 12]
    })
    credit?: number;
}