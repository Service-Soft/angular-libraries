import { inject, InjectionToken, Provider } from '@angular/core';

import { ListConfig } from './list-config.model';

const DEFAULT_LIST_CONFIG: ListConfig = {
    bordered: true
};

/**
 * The values every list below this injector uses when its inputs are not set.
 * Change them with provideListConfig.
 */
export const LIST_CONFIG: InjectionToken<ListConfig> = new InjectionToken<ListConfig>('LIST_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_LIST_CONFIG
});

/**
 * Changes the values lists use when their inputs are not set.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for LIST_CONFIG.
 */
export function provideListConfig(config: Partial<ListConfig>): Provider {
    return {
        provide: LIST_CONFIG,
        useFactory: (): ListConfig => ({
            ...inject(LIST_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_LIST_CONFIG,
            ...config
        })
    };
}