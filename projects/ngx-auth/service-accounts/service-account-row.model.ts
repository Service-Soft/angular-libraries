import { ServiceAccountModel } from 'zibri-contract';

import { ServiceAccountApiKeyRow } from './service-account-api-key-row.model';
import { ServiceAccountMcpToolRow } from './service-account-mcp-tool-row.model';
import { ServiceAccountSecret } from './service-account-secret.model';

/**
 * A service account as it shows in the list.
 */
export type ServiceAccountRow = {
    /**
     * The service account.
     */
    serviceAccount: ServiceAccountModel,
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * Its platform roles, in words, or undefined when the app offers none and it holds none.
     */
    roles: string | undefined,
    /**
     * Its roles in the tenant the user acts in, in words.
     */
    tenantRoles: string,
    /**
     * Its keys, oldest first.
     */
    apiKeys: ServiceAccountApiKeyRow[],
    /**
     * Whether the form changing its roles shows.
     */
    changingRoles: boolean,
    /**
     * Whether the form adding a key shows.
     */
    addingApiKey: boolean,
    /**
     * The key just created for it, or undefined.
     */
    secret: ServiceAccountSecret | undefined,
    /**
     * The tools its roles open, or undefined while they load or when the app shows none.
     */
    mcpTools: ServiceAccountMcpToolRow[] | undefined
};