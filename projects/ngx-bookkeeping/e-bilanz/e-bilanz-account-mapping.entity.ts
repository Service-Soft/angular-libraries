import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingService, E_BILANZ_CONFIG, EBilanzAccountMappingsLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { EBilanzAccountMappingModel } from 'zibri-contract';

/**
 * An account of the books mapped to a position of the taxonomy of its own, as the EBilanzAccountMappingService reads
 * and writes it for the account mappings of the E-Bilanz. Its account is chosen once, when it is mapped. Its texts are
 * the ones of provideEBilanzConfig and provideBookkeepingConfig.
 */
export class EBilanzAccountMapping implements EBilanzAccountMappingModel {
    /**
     * The id of the mapping.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The id of the account, which the api maps by: a mapping of another account is another mapping.
     */
    @Property.string({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.common.account,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        readonly: mapping => mapping.id != undefined,
        // the open accounts, and the one of the mapping, also when it was closed since
        loadOptions: async mapping => BookkeepingAccountUtilities.resolveOptions(
            await inject(BookkeepingService).resolveAccounts(),
            mapping.accountId
        )
    })
    accountId!: string;

    /**
     * The element name of the position, such as `bs.ass.currAss.cashEquiv.bank`.
     */
    @Property.string({
        displayName: () => getLabels().position,
        description: () => getLabels().positionHint
    })
    position!: string;

    /**
     * The element name of the position it reports as while its balance is a credit, or null for `position`.
     */
    @Property.string({
        displayName: () => getLabels().creditPosition,
        description: () => getLabels().creditPositionHint,
        required: false
    })
    creditPosition?: string | null;

    /**
     * The tenant keeping the books.
     */
    tenantId!: string;

    /**
     * The number and the name of the account, like '1200 Bank', or its id for an account the books don't have.
     */
    accountLabel?: string;
}

/**
 * Gets the texts of the account mappings of the app, as a text of the form runs in its injection context.
 * @returns The texts of the account mappings.
 */
function getLabels(): EBilanzAccountMappingsLabels {
    return inject(E_BILANZ_CONFIG).labels.accountMappings;
}