import { inject, InjectionToken, Provider } from '@angular/core';

import { AuthorizationConsentConfigChanges } from './authorization-consent-config-changes.model';
import { AuthorizationConsentConfig } from './authorization-consent-config.model';

/**
 * The values of the page where a person grants a client access when nothing changes them. Its texts are $localize,
 * which an app translates like its own, and resolved once the config is injected, so translations an app loads at
 * runtime apply as well.
 * @returns The default config.
 */
function getDefaultAuthorizationConsentConfig(): AuthorizationConsentConfig {
    return {
        baseUrl: undefined,
        permissions: [],
        labels: {
            title: clientName => $localize`:@@ngx-auth.authorization-consent.title:Connect ${clientName}:clientName:`,
            titleWithoutClient: $localize`:@@ngx-auth.authorization-consent.titleWithoutClient:Connect an app`,
            description: (clientName, redirectHost) => $localize`:@@ngx-auth.authorization-consent.description:${clientName}:clientName: asks to act as a service account in the tenant you act in. Only grant it if you started connecting it yourself. You are sent back to ${redirectHost}:redirectHost: afterwards.`,
            loading: $localize`:@@ngx-auth.authorization-consent.loading:Loading`,
            loadingFailed: $localize`:@@ngx-auth.authorization-consent.loadingFailed:The request couldn't be loaded. It may have expired or been decided already: start connecting the app again.`,
            refused: $localize`:@@ngx-auth.authorization-consent.refused:The app can't be connected, because it isn't one this application allows, or it asked in a way that isn't allowed.`,
            noTenant: $localize`:@@ngx-auth.authorization-consent.noTenant:Choose the tenant the app acts in first.`,
            noServiceAccounts: $localize`:@@ngx-auth.authorization-consent.noServiceAccounts:No service account is a member of the tenant you act in. Create one with roles in this tenant first.`,
            serviceAccount: $localize`:@@ngx-auth.authorization-consent.serviceAccount:Service account`,
            serviceAccountHint: $localize`:@@ngx-auth.authorization-consent.serviceAccountHint:The app acts as it, as far as its roles in this tenant allow`,
            permissions: $localize`:@@ngx-auth.authorization-consent.permissions:Permissions`,
            permissionsHint: $localize`:@@ngx-auth.authorization-consent.permissionsHint:What the app may do. You can revoke its access with the API keys of the service account.`,
            allow: $localize`:@@ngx-auth.authorization-consent.allow:Allow`,
            deny: $localize`:@@ngx-auth.authorization-consent.deny:Deny`,
            redirecting: clientName => $localize`:@@ngx-auth.authorization-consent.redirecting:Returning to ${clientName}:clientName:…`,
            redirectRefused: redirectHost => $localize`:@@ngx-auth.authorization-consent.redirectRefused:Your decision was saved, but you weren't sent back, because the address to return to isn't on ${redirectHost}:redirectHost:. Start connecting the app again.`,
            failed: $localize`:@@ngx-auth.authorization-consent.failed:Something went wrong. Please try again.`
        }
    };
}

/**
 * Where the authorization server is, what a person can grant a client and what the page shows, below this injector.
 * Change it with provideAuthorizationConsentConfig.
 */
export const AUTHORIZATION_CONSENT_CONFIG: InjectionToken<AuthorizationConsentConfig> = new InjectionToken<AuthorizationConsentConfig>(
    'AUTHORIZATION_CONSENT_CONFIG',
    { providedIn: 'root', factory: () => getDefaultAuthorizationConsentConfig() }
);

/**
 * Sets where the authorization server is, `{ baseUrl }`, and changes what a person can grant a client and what the
 * page shows, like the permissions or the labels to translate them. Values you leave out are taken from the parent
 * injector, including single labels.
 * @param config - The values to change.
 * @returns The provider for AUTHORIZATION_CONSENT_CONFIG.
 */
export function provideAuthorizationConsentConfig(config: AuthorizationConsentConfigChanges): Provider {
    return {
        provide: AUTHORIZATION_CONSENT_CONFIG,
        useFactory: (): AuthorizationConsentConfig => {
            const parent: AuthorizationConsentConfig = inject(AUTHORIZATION_CONSENT_CONFIG, { skipSelf: true, optional: true })
                ?? getDefaultAuthorizationConsentConfig();
            return {
                ...parent,
                ...config,
                baseUrl: config.baseUrl ?? parent.baseUrl,
                labels: { ...parent.labels, ...config.labels }
            };
        }
    };
}