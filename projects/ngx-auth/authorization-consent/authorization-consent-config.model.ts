import { InputOption } from '@service-soft/ui/input';

import { AuthorizationConsentLabels } from './authorization-consent-labels.model';

/**
 * Where the authorization server is, what a person can grant a client and what the page shows.
 */
export type AuthorizationConsentConfig = {
    /**
     * The url of the routes of the authorization server of your api, like 'https://api.example.com/oauth'. Undefined
     * until provideAuthorizationConsentConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The permissions a person can grant a client, by their name as the value. None by default.
     */
    permissions: InputOption<string>[],
    /**
     * The texts.
     */
    labels: AuthorizationConsentLabels
};