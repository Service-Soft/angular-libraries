import { inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingConfig,
    BookkeepingFixedAssetsLabels,
    BookkeepingService,
    JournalEntryOptionUtilities } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { FixedAssetValueChangeKind, JournalEntryDetailsModel } from 'zibri-contract';

import { FixedAssetValueChangeEntryUtilities } from './fixed-asset-value-change-entry.utilities';

/**
 * Writing a FixedAsset down or up, as its form asks for it: the entry that posted it already, if any, else the day it is
 * of, and by how much.
 */
export class FixedAssetValueChange {
    /**
     * The id of the entry that posted it already, like one written by hand. The api posts one without it.
     */
    @Property.string({
        displayName: () => getLabels().valueChangeEntry,
        description: () => getLabels().valueChangeEntryHint,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        required: false,
        loadOptions: async change => {
            const config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);
            const locale: string = inject(LOCALE_ID);
            const entries: JournalEntryDetailsModel[] = await FixedAssetValueChangeEntryUtilities
                .resolveEntries(change, inject(BookkeepingService));
            return JournalEntryOptionUtilities.resolveOptions(entries, config, locale);
        },
        // what the entry posted is what the asset is written down or up by, unless it did so with several
        change: async change => {
            const entries: JournalEntryDetailsModel[] = change.entryId == undefined
                ? []
                : await FixedAssetValueChangeEntryUtilities.resolveEntries(change, inject(BookkeepingService));
            const chosen: JournalEntryDetailsModel | undefined = entries.find(details => details.entry.id === change.entryId);
            return chosen == undefined ? {} : { amount: FixedAssetValueChangeEntryUtilities.resolveAmount(chosen, change) };
        },
        defaultWidths: [12, 12, 12]
    })
    entryId?: string;

    /**
     * By how much the book value changes.
     */
    @Property.number({
        displayName: () => getLabels().valueChangeAmount,
        min: change => BookkeepingAmountUtilities.resolveMinorUnit(change.currency),
        step: change => BookkeepingAmountUtilities.resolveMinorUnit(change.currency)
    })
    amount!: number;

    /**
     * The day it is of, today or before. Today by default. The one of the entry counts with one.
     */
    @Property.date({
        displayName: () => getLabels().valueChangeDate,
        default: () => new Date(),
        display: change => change.entryId == undefined,
        before: () => new Date()
    })
    date!: Date;

    /**
     * Whether it is a write-down or a write-up, which the form is opened with.
     */
    kind!: FixedAssetValueChangeKind;

    /**
     * The id of the asset account of the asset, which the form is opened with.
     */
    accountId!: string;

    /**
     * The day the asset was acquired, as a day of the books, which the form is opened with.
     */
    acquisitionDay!: Date;

    /**
     * The currency of the books, which the form is opened with.
     */
    currency?: string;
}

/**
 * Gets the texts of the fixed assets of the app, as a text of the form runs in its injection context.
 * @returns The texts of the fixed assets.
 */
function getLabels(): BookkeepingFixedAssetsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.fixedAssets;
}