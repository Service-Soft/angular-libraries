import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingFiscalYearsLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { BookkeepingAccountType, PostingRuleFixedAssetAccountsModel } from 'zibri-contract';

/**
 * The accounts the fixed assets of some asset accounts are posted on, like those of buildings or of vehicles, as a row of
 * the form of the posting rules. An account left empty is the one of every fixed asset.
 */
export class PostingRuleFixedAssetAccounts implements PostingRuleFixedAssetAccountsModel {
    /**
     * The ids of the asset accounts the fixed assets are held on, open ones.
     */
    @Property.array({
        displayName: () => getLabels().assetAccounts,
        required: true,
        items: {
            type: 'string',
            restrictToOptions: true,
            searchable: true,
            // the open accounts, and those of the rule, also when they were closed since
            loadOptions: async rule => (await inject(BookkeepingService).resolveAccounts())
                .filter(account => account.type === BookkeepingAccountType.ASSET
                    && (account.closedAt == undefined || rule.accountIds?.includes(account.id)))
                .map(account => ({ label: BookkeepingAccountUtilities.getLabel(account), value: account.id }))
        },
        defaultWidths: [12, 12, 12]
    })
    accountIds!: string[];

    /**
     * The id of the account their depreciation is posted on.
     */
    @Property.string({
        displayName: () => getLabels().depreciation,
        required: false,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        loadOptions: async rule => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rule.depreciationAccountId ?? undefined
        ),
        defaultWidths: [4, 4, 12]
    })
    depreciationAccountId?: string | null;

    /**
     * The id of the account their write-downs are posted on.
     */
    @Property.string({
        displayName: () => getLabels().writeDowns,
        required: false,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        loadOptions: async rule => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rule.writeDownAccountId ?? undefined
        ),
        defaultWidths: [4, 4, 12]
    })
    writeDownAccountId?: string | null;

    /**
     * The id of the account their write-ups are posted on.
     */
    @Property.string({
        displayName: () => getLabels().writeUps,
        required: false,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        loadOptions: async rule => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            rule.writeUpAccountId ?? undefined
        ),
        defaultWidths: [4, 4, 12]
    })
    writeUpAccountId?: string | null;
}

/**
 * Gets the texts of the fiscal years of the app, as the properties of a form run in its injection context.
 * @returns The texts of the fiscal years.
 */
function getLabels(): BookkeepingFiscalYearsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.fiscalYears;
}
