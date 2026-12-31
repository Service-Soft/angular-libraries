import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { InputOption } from '@service-soft/ui/input';
import { ZIBRI_SERVICE_ACCOUNT_LIMITS } from 'zibri-contract';

import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The form that adds a key to a service account: its name, the day it stops working at the end of, its permissions,
 * whether it acts only in the tenant the user acts in, and whether it is only exchanged for tokens bound to a DPoP
 * key. Its texts and the permissions to choose from are the ones of provideServiceAccountsConfig.
 */
export class NewServiceAccountApiKey {
    /**
     * What sends it, like the assistant of the team.
     */
    @Property.string({
        displayName: () => getLabels().apiKeyName,
        description: () => getLabels().apiKeyNameHint,
        maxLength: ZIBRI_SERVICE_ACCOUNT_LIMITS.API_KEY_NAME_MAX_LENGTH,
        autocomplete: 'off'
    })
    name!: string;

    /**
     * The day it stops working at the end of, or undefined for a key that works until it is revoked.
     */
    @Property.date({
        displayName: () => getLabels().expiresAt,
        description: () => getLabels().expiresAtHint,
        required: false,
        after: () => new Date(new Date().setHours(0, 0, 0, 0))
    })
    expiresOn?: Date;

    /**
     * What it may do, as far as the roles of the account allow it.
     */
    @Property.array({
        displayName: () => getLabels().permissions,
        description: () => getLabels().permissionsHint,
        required: false,
        defaultWidths: [12, 12, 12],
        items: { type: 'string', restrictToOptions: true, loadOptions: async () => await Promise.resolve(resolvePermissions()) }
    })
    permissions?: string[];

    /**
     * Whether it acts only in the tenant the user acts in, or undefined outside of a tenant, where it acts in every
     * tenant of the account. The form starts with it inside of one, as the conservative choice.
     */
    @Property.boolean({
        displayName: () => getLabels().bindToTenant,
        description: () => getLabels().bindToTenantHint,
        required: false,
        display: apiKey => apiKey.bindToTenant !== undefined,
        defaultWidths: [12, 12, 12]
    })
    bindToTenant?: boolean;

    /**
     * Whether it is only exchanged for tokens bound to a DPoP key, and never taken in a header, unlike the key of an
     * MCP client.
     */
    @Property.boolean({
        displayName: () => getLabels().requireDpop,
        description: () => getLabels().requireDpopHint,
        required: false,
        default: false,
        defaultWidths: [12, 12, 12]
    })
    requireDpop!: boolean;
}

/**
 * Gets the texts of the service accounts, in the injection context of the form.
 * @returns The labels of provideServiceAccountsConfig.
 */
function getLabels(): ServiceAccountsLabels {
    return inject(SERVICE_ACCOUNTS_CONFIG).labels;
}

/**
 * Resolves the permissions to choose from, in the injection context of the field.
 * @returns The permissions of provideServiceAccountsConfig, by their labels.
 */
function resolvePermissions(): InputOption<string>[] {
    return inject(SERVICE_ACCOUNTS_CONFIG).permissions;
}