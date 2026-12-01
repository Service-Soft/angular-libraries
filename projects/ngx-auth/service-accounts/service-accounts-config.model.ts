import { HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';

import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * Where the service accounts are, what can be chosen for them, and what their view shows.
 */
export type ServiceAccountsConfig = {
    /**
     * The url of the routes of the service accounts of your api, like 'https://api.example.com/service-accounts'.
     * Undefined until provideServiceAccountsConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The url of the route of the MCP tools of a service account, like 'https://api.example.com/service-account-tools',
     * which the id of the account is added to. The view shows the tools of each account only with it. Undefined by
     * default.
     */
    mcpToolsBaseUrl: string | undefined,
    /**
     * The platform roles a service account can be given, by their name as the value. None by default.
     */
    roles: InputOption<string>[],
    /**
     * The tenant roles a service account can be given in the tenant the user acts in, by their name as the value. None
     * by default.
     */
    tenantRoles: InputOption<string>[],
    /**
     * The permissions an API key can list, of either level, by their name as the value. None by default.
     */
    permissions: InputOption<string>[],
    /**
     * Whether the user may create service accounts, change their roles, create and revoke their keys and delete them,
     * like with `service-accounts.manage`, which the view shows its forms by while its `canManage` isn't set. False by
     * default.
     */
    canManage: boolean,
    /**
     * How moments show, like when a key expires, as the options of Intl.DateTimeFormat in the LOCALE_ID of the app. A
     * medium date and a short time by default.
     */
    dateTimeFormat: Intl.DateTimeFormatOptions,
    /**
     * The level of the heading of the view. Its sections are headed one level below. 2 by default.
     */
    headingLevel: HeadingLevel,
    /**
     * The texts.
     */
    labels: ServiceAccountsLabels
};
