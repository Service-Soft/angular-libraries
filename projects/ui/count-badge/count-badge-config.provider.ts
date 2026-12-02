import { inject, InjectionToken, Provider } from '@angular/core';

import { CountBadgeConfig } from './count-badge-config.model';

// error like the badges of notifications in most apps: a count that waits for the user stands out from everything else.
const DEFAULT_COUNT_BADGE_CONFIG: CountBadgeConfig = {
    color: 'error',
    max: 99,
    placement: 'inline'
};

/**
 * The values every count badge below this injector uses when its inputs are not set.
 * Change them with provideCountBadgeConfig.
 */
export const COUNT_BADGE_CONFIG: InjectionToken<CountBadgeConfig> = new InjectionToken<CountBadgeConfig>('COUNT_BADGE_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_COUNT_BADGE_CONFIG
});

/**
 * Changes the values count badges use when their inputs are not set.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for COUNT_BADGE_CONFIG.
 */
export function provideCountBadgeConfig(config: Partial<CountBadgeConfig>): Provider {
    return {
        provide: COUNT_BADGE_CONFIG,
        useFactory: (): CountBadgeConfig => ({
            ...inject(COUNT_BADGE_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_COUNT_BADGE_CONFIG,
            ...config
        })
    };
}