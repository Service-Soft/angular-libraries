import { inject, InjectionToken, Provider } from '@angular/core';

import { BarChartConfig } from './bar-chart-config.model';

/**
 * The values of a bar chart when nothing changes them. Its texts are $localize, which an app translates like its own,
 * and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultBarChartConfig(): BarChartConfig {
    return {
        height: 240,
        format: {},
        palette: undefined,
        tableLabel: $localize`:@@ui.barChart.tableLabel:Show the values as a table`
    };
}

/**
 * The values every bar chart below this injector uses when its inputs are not set, and its texts.
 * Change them with provideBarChartConfig.
 */
export const BAR_CHART_CONFIG: InjectionToken<BarChartConfig> = new InjectionToken<BarChartConfig>('BAR_CHART_CONFIG', {
    providedIn: 'root',
    factory: () => getDefaultBarChartConfig()
});

/**
 * Changes the values bar charts use when their inputs are not set, and their texts.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for BAR_CHART_CONFIG.
 */
export function provideBarChartConfig(config: Partial<BarChartConfig>): Provider {
    return {
        provide: BAR_CHART_CONFIG,
        useFactory: (): BarChartConfig => ({
            ...inject(BAR_CHART_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultBarChartConfig(),
            ...config
        })
    };
}
