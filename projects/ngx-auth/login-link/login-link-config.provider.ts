import { inject, InjectionToken, Provider } from '@angular/core';

import { LoginLinkConfigChanges } from './login-link-config-changes.model';
import { LoginLinkConfig } from './login-link-config.model';

/**
 * How the page a link to log in with opens looks and works when nothing changes it. Its texts are $localize, which an
 * app translates like its own, and resolved once the config is injected, so translations an app loads at runtime apply
 * as well.
 * @returns The default config.
 */
function getDefaultLoginLinkConfig(): LoginLinkConfig {
    return {
        labels: {
            title: $localize`:@@ngx-auth.login-link.title:Log in`,
            message: $localize`:@@ngx-auth.login-link.message:Log in with the link from your email. It works once.`,
            login: $localize`:@@ngx-auth.login-link.login:Log in`,
            email: $localize`:@@ngx-auth.login-link.email:Email`,
            requestLoginLink: $localize`:@@ngx-auth.login-link.requestLoginLink:Email me a new link`,
            loginLinkSent: $localize`:@@ngx-auth.login-link.loginLinkSent:If that email has an account, a new link to log in is on its way.`,
            invalid: $localize`:@@ngx-auth.login-link.invalid:This link doesn't work. Ask for a new one.`,
            failed: $localize`:@@ngx-auth.login-link.failed:Something went wrong. Please try again.`
        }
    };
}

/**
 * How the page a link to log in with opens looks and works. Change it with provideLoginLinkConfig.
 */
export const LOGIN_LINK_CONFIG: InjectionToken<LoginLinkConfig> = new InjectionToken<LoginLinkConfig>('LOGIN_LINK_CONFIG', {
    providedIn: 'root',
    factory: () => getDefaultLoginLinkConfig()
});

/**
 * Changes how the page a link to log in with opens looks and works, like its texts to translate them. Values you leave
 * out keep the ones of the parent injector, including single labels.
 * @param config - The values to change.
 * @returns The provider for LOGIN_LINK_CONFIG.
 */
export function provideLoginLinkConfig(config: LoginLinkConfigChanges): Provider {
    return {
        provide: LOGIN_LINK_CONFIG,
        useFactory: (): LoginLinkConfig => {
            const parent: LoginLinkConfig = inject(LOGIN_LINK_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultLoginLinkConfig();
            return { ...parent, ...config, labels: { ...parent.labels, ...config.labels } };
        }
    };
}