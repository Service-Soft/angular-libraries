import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { InputOption } from '@service-soft/ui/input';
import { ServiceAccountApiKeyModel, ZIBRI_SERVICE_ACCOUNT_LIMITS } from 'zibri-contract';

import { SERVICE_ACCOUNTS_CONFIG } from './service-accounts-config.provider';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * A service account, as the ServiceAccountEntityService reads it for the table and the dialogs of the service
 * accounts: its name, its roles and its roles in the tenant the user acts in, each undefined while the view offers
 * none, and its API keys, which its dialog adds and revokes right away, with the MCP tools it can use. Its texts and
 * the roles to choose from are the ones of provideServiceAccountsConfig.
 */
export class ServiceAccount {
    /**
     * The id of the service account.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * What it is for, like assistant, which it is named once, as it is created. Its dialog is headed by it after that.
     */
    @Property.string({
        displayName: () => getLabels().name,
        description: () => getLabels().nameHint,
        maxLength: ZIBRI_SERVICE_ACCOUNT_LIMITS.NAME_MAX_LENGTH,
        autocomplete: 'off',
        display: serviceAccount => serviceAccount.id == undefined,
        defaultWidths: [12, 12, 12]
    })
    name!: string;

    /**
     * Its own roles, which apply in every tenant, or undefined while it has none and the app offers none.
     */
    @Property.array({
        displayName: () => getLabels().roles,
        description: () => getLabels().rolesHint,
        required: false,
        display: serviceAccount => serviceAccount.roles !== undefined,
        defaultWidths: [12, 12, 12],
        items: { type: 'string', restrictToOptions: true, loadOptions: async () => await Promise.resolve(resolveOptions('roles')) }
    })
    roles?: string[];

    /**
     * Its roles in the tenant the user acts in, or undefined while the view offers none: outside of a tenant, or in an
     * app that offers none.
     */
    @Property.array({
        displayName: () => getLabels().tenantRoles,
        description: () => getLabels().tenantRolesHint,
        required: false,
        display: serviceAccount => serviceAccount.tenantRoles !== undefined,
        defaultWidths: [12, 12, 12],
        items: { type: 'string', restrictToOptions: true, loadOptions: async () => await Promise.resolve(resolveOptions('tenantRoles')) }
    })
    tenantRoles?: string[];

    /**
     * Its keys, never with their secret, which its dialog adds and revokes right away, so they are never sent with it.
     */
    @Property.custom({
        displayName: () => getLabels().apiKeys,
        component: async () => (await import('./service-account-api-keys-field.component')).ServiceAccountApiKeysFieldComponent,
        omitForCreate: true,
        required: false,
        isEqual: () => true,
        defaultWidths: [12, 12, 12]
    })
    apiKeys!: ServiceAccountApiKeyModel[];
}

/**
 * Gets the texts of the service accounts, in the injection context of a form or a table.
 * @returns The labels of provideServiceAccountsConfig.
 */
function getLabels(): ServiceAccountsLabels {
    return inject(SERVICE_ACCOUNTS_CONFIG).labels;
}

/**
 * Resolves the roles to choose from, in the injection context of the field.
 * @param key - Which of them: the platform roles or the ones in the tenant.
 * @returns The roles of provideServiceAccountsConfig, by their labels.
 */
function resolveOptions(key: 'roles' | 'tenantRoles'): InputOption<string>[] {
    return inject(SERVICE_ACCOUNTS_CONFIG)[key];
}