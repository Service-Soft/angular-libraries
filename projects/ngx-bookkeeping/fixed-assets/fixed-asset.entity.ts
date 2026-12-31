import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAccountUtilities,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingFixedAssetsLabels,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { BookkeepingAccountType } from 'zibri-contract';

/**
 * A fixed asset of the books of provideBookkeepingConfig, as the FixedAssetService reads and writes it, like a laptop
 * bought for the business: what it cost, on which asset account, and over how many months it depreciates in equal
 * amounts from the month it was acquired, which the api posts at the end of each month, unless it doesn't wear out. An asset doesn't change: a
 * mistake is corrected by the asset that replaces it, and one sold or scrapped is disposed of. Its days are the local
 * days the date inputs show, its amounts numbers in steps of the minor unit of its currency. Its texts are the ones of
 * provideBookkeepingConfig.
 */
export class FixedAsset {
    /**
     * The id of the asset.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * What the asset is, like "Laptop".
     */
    @Property.string({ displayName: () => getLabels().name, description: () => getLabels().nameHint })
    name!: string;

    /**
     * The id of the asset account it is on, like office equipment.
     */
    @Property.string({
        displayName: () => getCommonLabels().account,
        description: () => getLabels().accountHint,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        // the open asset accounts, which the api only takes, and the one of the asset, also when it was closed since
        loadOptions: async asset => BookkeepingAccountUtilities.resolveOptions(
            (await inject(BookkeepingService).resolveAccounts()).filter(account => account.type === BookkeepingAccountType.ASSET),
            asset.accountId
        )
    })
    accountId!: string;

    /**
     * The day it was acquired, today or before, from whose month on it depreciates.
     */
    @Property.date({ displayName: () => getLabels().acquisitionDate, before: () => new Date() })
    acquisitionDate!: Date;

    /**
     * What it cost, without the VAT that is deducted as input tax.
     */
    @Property.number({
        displayName: () => getLabels().cost,
        description: () => getLabels().costHint,
        min: 0,
        step: asset => BookkeepingAmountUtilities.resolveMinorUnit(asset.currency)
    })
    cost!: number;

    /**
     * Whether it doesn't wear out, like land, art or a domain, so that nothing of it is depreciated.
     */
    @Property.boolean({
        displayName: () => getLabels().doesNotWearOut,
        description: () => getLabels().doesNotWearOutHint,
        required: false,
        defaultWidths: [12, 12, 12]
    })
    doesNotWearOut?: boolean;

    /**
     * The months it depreciates over, like 36 for a computer, undefined for one that doesn't wear out.
     */
    @Property.number({
        displayName: () => getLabels().usefulLifeMonths,
        description: () => getLabels().usefulLifeMonthsHint,
        display: asset => asset.doesNotWearOut !== true,
        min: 1,
        step: 1
    })
    usefulLifeMonths?: number;

    // what the api answers beside, which the form doesn't show, of which the table shows some.
    /**
     * What has been depreciated of it so far, as a decimal string.
     */
    @Property.string({ displayName: () => getLabels().depreciated, omitForCreate: true, readonly: true, display: false, required: false })
    depreciated?: string;

    /**
     * What it is still worth in the books, as a decimal string.
     */
    @Property.string({ displayName: () => getLabels().bookValue, omitForCreate: true, readonly: true, display: false, required: false })
    bookValue?: string;

    /**
     * The day it was disposed of, as a day of the books, undefined while it is in use.
     */
    @Property.date({ displayName: () => getLabels().status, omitForCreate: true, readonly: true, display: false, required: false })
    disposalDate?: Date;

    /**
     * Whether it may be written up, like one written down before that is no goodwill.
     */
    canBeWrittenUp?: boolean;

    /**
     * Whether it only leaves with the business it belongs to, like a goodwill.
     */
    leavesWithBusiness?: boolean;

    /**
     * The currency of the amounts, the one of the books, which the view sets once their settings loaded.
     */
    currency?: string;

    /**
     * The id of the expense that bought it, if it was recorded from one.
     */
    expenseId?: string;

    /**
     * The id of the asset this one corrects.
     */
    correctsAssetId?: string;

    /**
     * The id of the asset that corrects this one.
     */
    correctedByAssetId?: string;
}

/**
 * Gets the texts of the fixed assets of the app, as a text of the form runs in its injection context.
 * @returns The texts of the fixed assets.
 */
function getLabels(): BookkeepingFixedAssetsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.fixedAssets;
}

/**
 * Gets the common texts of the books of the app, as a text of the form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): BookkeepingCommonLabels {
    return inject(BOOKKEEPING_CONFIG).labels.common;
}