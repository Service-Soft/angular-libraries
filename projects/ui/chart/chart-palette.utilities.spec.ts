import { describe, expect, test } from 'vitest';

import { ChartConfig } from './chart-config.model';
import { ChartPaletteUtilities } from './chart-palette.utilities';

const CONFIG: ChartConfig = {
    palettes: {
        brand: ['var(--color-chart-brand-1)', 'var(--color-chart-brand-2)'],
        traffic: { from: 'red', to: 'green', steps: 3 }
    },
    palette: 'brand'
};

describe('ChartPaletteUtilities', () => {
    test('takes the colors of a named palette one after the other', () => {
        expect(ChartPaletteUtilities.resolveColors('brand', 2, CONFIG)).toEqual(['var(--color-chart-brand-1)', 'var(--color-chart-brand-2)']);
        expect(ChartPaletteUtilities.resolveColors('brand', 1, CONFIG)).toEqual(['var(--color-chart-brand-1)']);
    });

    test('takes the colors of a palette given as it is', () => {
        expect(ChartPaletteUtilities.resolveColors(['#123456', '#654321'], 2, CONFIG)).toEqual(['#123456', '#654321']);
    });

    test('mixes the steps of a gradient from its first color to its last', () => {
        expect(ChartPaletteUtilities.resolveColors('traffic', 3, CONFIG)).toEqual([
            'color-mix(in oklab, red, green 0%)',
            'color-mix(in oklab, red, green 50%)',
            'color-mix(in oklab, red, green 100%)'
        ]);
    });

    test('spreads a gradient without steps over the series', () => {
        expect(ChartPaletteUtilities.resolveColors({ from: 'red', to: 'green' }, 5, CONFIG)).toEqual([
            'color-mix(in oklab, red, green 0%)',
            'color-mix(in oklab, red, green 25%)',
            'color-mix(in oklab, red, green 50%)',
            'color-mix(in oklab, red, green 75%)',
            'color-mix(in oklab, red, green 100%)'
        ]);
        expect(ChartPaletteUtilities.resolveColors({ from: 'red', to: 'green' }, 1, CONFIG)).toEqual(['red']);
    });

    test('throws in development for more series than colors and for an unknown palette', () => {
        expect(() => ChartPaletteUtilities.resolveColors('brand', 3, CONFIG)).toThrow('The palette has 2 colors for the 3 series of the chart.');
        expect(() => ChartPaletteUtilities.resolveColors('unknown', 1, CONFIG)).toThrow('There is no chart palette "unknown".');
    });
});