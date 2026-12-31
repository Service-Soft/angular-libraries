import { inject, InjectionToken, Provider } from '@angular/core';

import { ChartConfig } from './chart-config.model';

// the orders of the tokens were checked with a validator of the separation for readers with a color vision deficiency
// and of the normal one, on the surfaces of both modes: each neighbour stays apart. Another order of the same colors
// may not, so a change of one is checked again.
const DEFAULT_CHART_CONFIG: ChartConfig = {
    palettes: {
        default: [
            'var(--color-chart-brand-1)',
            'var(--color-chart-brand-2)',
            'var(--color-chart-2)',
            'var(--color-chart-3)',
            'var(--color-chart-4)',
            'var(--color-chart-5)',
            'var(--color-chart-6)',
            'var(--color-chart-7)'
        ],
        categorical: [
            'var(--color-chart-1)',
            'var(--color-chart-2)',
            'var(--color-chart-3)',
            'var(--color-chart-4)',
            'var(--color-chart-5)',
            'var(--color-chart-6)',
            'var(--color-chart-7)',
            'var(--color-chart-8)'
        ],
        brand: ['var(--color-chart-brand-1)', 'var(--color-chart-brand-2)']
    },
    palette: 'default'
};

/**
 * The palettes every chart below this injector chooses from, and the one it uses unless it names another.
 * Change them with provideChartConfig.
 */
export const CHART_CONFIG: InjectionToken<ChartConfig> = new InjectionToken<ChartConfig>('CHART_CONFIG', {
    providedIn: 'root',
    factory: () => DEFAULT_CHART_CONFIG
});

/**
 * Adds palettes, or changes them or the one charts use unless they name another.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector, and the palettes are added to its palettes.
 * @param config - The values to change.
 * @returns The provider for CHART_CONFIG.
 */
export function provideChartConfig(config: Partial<ChartConfig>): Provider {
    return {
        provide: CHART_CONFIG,
        useFactory: (): ChartConfig => {
            const parent: ChartConfig = inject(CHART_CONFIG, { skipSelf: true, optional: true }) ?? DEFAULT_CHART_CONFIG;
            return { ...parent, ...config, palettes: { ...parent.palettes, ...config.palettes } };
        }
    };
}