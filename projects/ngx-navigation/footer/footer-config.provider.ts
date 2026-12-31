import { inject, InjectionToken, Provider } from '@angular/core';

import { FooterConfig } from './footer-config.model';

const DEFAULT_FOOTER_CONFIG: FooterConfig = {
    color: 'surface-container'
};

/**
 * The values every footer below this injector uses when its inputs are not set. Change them with provideFooterConfig.
 */
export const FOOTER_CONFIG: InjectionToken<FooterConfig> = new InjectionToken<FooterConfig>('FOOTER_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_FOOTER_CONFIG
});

/**
 * Changes the values the footer uses when its inputs are not set, like its color.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for FOOTER_CONFIG.
 */
export function provideFooterConfig(config: Partial<FooterConfig>): Provider {
    return {
        provide: FOOTER_CONFIG,
        useFactory: (): FooterConfig => ({
            ...inject(FOOTER_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_FOOTER_CONFIG,
            ...config
        })
    };
}