import { AuthorizationConsentConfig } from './authorization-consent-config.model';
import { AuthorizationConsentLabels } from './authorization-consent-labels.model';

/**
 * The values to change in the config of the page where a person grants a client access. Everything is optional,
 * including every single label, but the requests need the url once.
 */
export type AuthorizationConsentConfigChanges = Partial<Omit<AuthorizationConsentConfig, 'baseUrl' | 'labels'>> & {
    /**
     * The url of the routes of the authorization server of your api, like 'https://api.example.com/oauth'.
     */
    baseUrl?: string,
    /**
     * The labels to change.
     */
    labels?: Partial<AuthorizationConsentLabels>
};