import { inject, InjectionToken, Provider } from '@angular/core';

import { MetricConfig } from './metric-config.model';

const DEFAULT_METRIC_CONFIG: MetricConfig = {
    format: {}
};

/**
 * The values every metric below this injector uses when its inputs are not set.
 * Change them with provideMetricConfig.
 */
export const METRIC_CONFIG: InjectionToken<MetricConfig> = new InjectionToken<MetricConfig>('METRIC_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_METRIC_CONFIG
});

/**
 * Changes the values metrics use when their inputs are not set.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for METRIC_CONFIG.
 */
export function provideMetricConfig(config: Partial<MetricConfig>): Provider {
    return {
        provide: METRIC_CONFIG,
        useFactory: (): MetricConfig => ({
            ...inject(METRIC_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_METRIC_CONFIG,
            ...config
        })
    };
}