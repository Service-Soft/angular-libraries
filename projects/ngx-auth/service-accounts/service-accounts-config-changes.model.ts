import { ServiceAccountsConfig } from './service-accounts-config.model';
import { ServiceAccountsLabels } from './service-accounts-labels.model';

/**
 * The values to change in the config of the service accounts. Everything is optional, including every single label,
 * but the requests need the url once.
 */
export type ServiceAccountsConfigChanges = Partial<Omit<ServiceAccountsConfig, 'baseUrl' | 'mcpToolsBaseUrl' | 'labels'>> & {
    /**
     * The url of the routes of the service accounts of your api, like 'https://api.example.com/service-accounts'.
     */
    baseUrl?: string,
    /**
     * The url of the route of the MCP tools of a service account, like 'https://api.example.com/service-account-tools'.
     */
    mcpToolsBaseUrl?: string,
    /**
     * The labels to change.
     */
    labels?: Partial<ServiceAccountsLabels>
};
