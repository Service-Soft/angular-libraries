import { inject, InjectionToken, Provider } from '@angular/core';

import { ServiceAccountsConfigChanges } from './service-accounts-config-changes.model';
import { ServiceAccountsConfig } from './service-accounts-config.model';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The texts of the service accounts when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultServiceAccountsLabels(): ServiceAccountsLabels {
    return {
        title: $localize`:@@ngx-auth.service-accounts.title:Service accounts`,
        description: $localize`:@@ngx-auth.service-accounts.description:Accounts of AI assistants and integrations. They never log in, and call the api with their API keys.`,
        loading: $localize`:@@ngx-auth.service-accounts.loading:Loading`,
        loadingFailed: $localize`:@@ngx-auth.service-accounts.loadingFailed:The service accounts couldn't be loaded.`,
        failed: $localize`:@@ngx-auth.service-accounts.failed:Something went wrong. Please try again.`,
        noServiceAccounts: $localize`:@@ngx-auth.service-accounts.noServiceAccounts:There are no service accounts yet.`,
        create: $localize`:@@ngx-auth.service-accounts.create:Create a service account`,
        name: $localize`:@@ngx-auth.service-accounts.name:Name`,
        nameHint: $localize`:@@ngx-auth.service-accounts.nameHint:What it is for, like assistant: lowercase letters, digits and hyphens between them`,
        roles: $localize`:@@ngx-auth.service-accounts.roles:Roles`,
        rolesHint: $localize`:@@ngx-auth.service-accounts.rolesHint:Its own roles, which apply in every tenant`,
        tenantRoles: $localize`:@@ngx-auth.service-accounts.tenantRoles:Roles in this tenant`,
        tenantRolesHint: $localize`:@@ngx-auth.service-accounts.tenantRolesHint:What it may do in the tenant you act in`,
        none: $localize`:@@ngx-auth.service-accounts.none:None`,
        save: $localize`:@@ngx-auth.service-accounts.save:Save`,
        cancel: $localize`:@@ngx-auth.service-accounts.cancel:Cancel`,
        created: name => $localize`:@@ngx-auth.service-accounts.created:The service account ${name}:name: was created.`,
        changeRoles: $localize`:@@ngx-auth.service-accounts.changeRoles:Change the roles`,
        rolesSaved: name => $localize`:@@ngx-auth.service-accounts.rolesSaved:The roles of ${name}:name: were saved.`,
        delete: $localize`:@@ngx-auth.service-accounts.delete:Delete`,
        deleteQuestion: name => $localize`:@@ngx-auth.service-accounts.deleteQuestion:Delete the service account ${name}:name:?`,
        deleteWarning: $localize`:@@ngx-auth.service-accounts.deleteWarning:Its API keys are revoked, and everything that sends one of them is refused. What it proposed, like approval requests, stays for a person to decide.`,
        deleted: name => $localize`:@@ngx-auth.service-accounts.deleted:The service account ${name}:name: was deleted.`,
        apiKeys: $localize`:@@ngx-auth.service-accounts.apiKeys:API keys`,
        noApiKeys: $localize`:@@ngx-auth.service-accounts.noApiKeys:It has no API key yet.`,
        addApiKey: $localize`:@@ngx-auth.service-accounts.addApiKey:Add an API key`,
        apiKeyName: $localize`:@@ngx-auth.service-accounts.apiKeyName:Name of the key`,
        apiKeyNameHint: $localize`:@@ngx-auth.service-accounts.apiKeyNameHint:What sends it, like the assistant of the team`,
        permissions: $localize`:@@ngx-auth.service-accounts.permissions:Permissions`,
        permissionsHint: $localize`:@@ngx-auth.service-accounts.permissionsHint:What the key may do, as far as the roles of the account allow it`,
        expiresAt: $localize`:@@ngx-auth.service-accounts.expiresAt:Expires`,
        expiresAtHint: $localize`:@@ngx-auth.service-accounts.expiresAtHint:The key stops working at the end of the day. Leave it empty for a key that works until it is revoked.`,
        neverExpires: $localize`:@@ngx-auth.service-accounts.neverExpires:Never`,
        bindToTenant: $localize`:@@ngx-auth.service-accounts.bindToTenant:Only in the tenant you act in`,
        bindToTenantHint: $localize`:@@ngx-auth.service-accounts.bindToTenantHint:Otherwise the key acts in every tenant the account is a member of`,
        requireDpop: $localize`:@@ngx-auth.service-accounts.requireDpop:Only for tokens bound to a key of the client (DPoP)`,
        requireDpopHint: $localize`:@@ngx-auth.service-accounts.requireDpopHint:Such a key is only exchanged for tokens, and never taken in a header. Leave it off for an MCP client, which sends the key itself.`,
        actsIn: $localize`:@@ngx-auth.service-accounts.actsIn:Acts in`,
        thisTenant: $localize`:@@ngx-auth.service-accounts.thisTenant:This tenant only`,
        otherTenant: $localize`:@@ngx-auth.service-accounts.otherTenant:Another tenant only`,
        everyTenant: $localize`:@@ngx-auth.service-accounts.everyTenant:Every tenant of the account`,
        lastUsedAt: $localize`:@@ngx-auth.service-accounts.lastUsedAt:Last used`,
        neverUsed: $localize`:@@ngx-auth.service-accounts.neverUsed:Never`,
        createdAt: $localize`:@@ngx-auth.service-accounts.createdAt:Created`,
        apiKeyCreated: name => $localize`:@@ngx-auth.service-accounts.apiKeyCreated:The API key ${name}:name: was created.`,
        secretTitle: name => $localize`:@@ngx-auth.service-accounts.secretTitle:The API key ${name}:name:`,
        secretWarning: $localize`:@@ngx-auth.service-accounts.secretWarning:Copy the key now and keep it where its client reads it. You won't see it again: only a hash of it is stored.`,
        copy: $localize`:@@ngx-auth.service-accounts.copy:Copy the key`,
        copied: $localize`:@@ngx-auth.service-accounts.copied:The key was copied.`,
        copyFailed: $localize`:@@ngx-auth.service-accounts.copyFailed:The key couldn't be copied. Select it and copy it yourself.`,
        done: $localize`:@@ngx-auth.service-accounts.done:Done`,
        revoke: $localize`:@@ngx-auth.service-accounts.revoke:Revoke`,
        revokeQuestion: name => $localize`:@@ngx-auth.service-accounts.revokeQuestion:Revoke the API key ${name}:name:?`,
        revokeWarning: $localize`:@@ngx-auth.service-accounts.revokeWarning:Everything that sends the key is refused from then on. Its client needs a new key to call again.`,
        revoked: name => $localize`:@@ngx-auth.service-accounts.revoked:The API key ${name}:name: was revoked.`,
        mcpTools: $localize`:@@ngx-auth.service-accounts.mcpTools:MCP tools it can use`,
        mcpToolsDescription: $localize`:@@ngx-auth.service-accounts.mcpToolsDescription:By its roles in the tenant you act in. A key that lists fewer permissions opens fewer of them.`,
        noMcpTools: $localize`:@@ngx-auth.service-accounts.noMcpTools:Its roles open none of the tools.`,
        mcpToolsLoadingFailed: $localize`:@@ngx-auth.service-accounts.mcpToolsLoadingFailed:The tools couldn't be loaded.`,
        readTool: $localize`:@@ngx-auth.service-accounts.readTool:Reads`,
        writeTool: $localize`:@@ngx-auth.service-accounts.writeTool:Proposes changes, which a person approves, or a rule of the app at once`
    };
}

/**
 * The values of the service accounts when nothing changes them. Their texts are $localize, which an app translates
 * like its own, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultServiceAccountsConfig(): ServiceAccountsConfig {
    return {
        baseUrl: undefined,
        mcpToolsBaseUrl: undefined,
        roles: [],
        tenantRoles: [],
        permissions: [],
        canManage: false,
        dateTimeFormat: { dateStyle: 'medium', timeStyle: 'short' },
        headingLevel: 2,
        labels: getDefaultServiceAccountsLabels()
    };
}

/**
 * Where the service accounts are, what can be chosen for them and what their view shows, below this injector. Change
 * it with provideServiceAccountsConfig.
 */
export const SERVICE_ACCOUNTS_CONFIG: InjectionToken<ServiceAccountsConfig> = new InjectionToken<ServiceAccountsConfig>(
    'SERVICE_ACCOUNTS_CONFIG',
    { providedIn: 'root', factory: () => getDefaultServiceAccountsConfig() }
);

/**
 * Sets where the service accounts are, `{ baseUrl }`, and the route of their MCP tools, and changes what can be chosen
 * for them and what their view shows, like the roles, the permissions of a key or the labels to translate them.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it. Values
 * you leave out are taken from the parent injector, including single labels.
 * @param config - The values to change.
 * @returns The provider for SERVICE_ACCOUNTS_CONFIG.
 */
export function provideServiceAccountsConfig(config: ServiceAccountsConfigChanges): Provider {
    return {
        provide: SERVICE_ACCOUNTS_CONFIG,
        useFactory: (): ServiceAccountsConfig => {
            const parent: ServiceAccountsConfig = inject(SERVICE_ACCOUNTS_CONFIG, { skipSelf: true, optional: true })
                ?? getDefaultServiceAccountsConfig();
            return {
                ...parent,
                ...config,
                baseUrl: config.baseUrl ?? parent.baseUrl,
                mcpToolsBaseUrl: config.mcpToolsBaseUrl ?? parent.mcpToolsBaseUrl,
                labels: { ...parent.labels, ...config.labels }
            };
        }
    };
}