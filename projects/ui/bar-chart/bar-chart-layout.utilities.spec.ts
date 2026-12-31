import { describe, expect, test } from 'vitest';

import { BarChartLayoutUtilities } from './bar-chart-layout.utilities';

describe('BarChartLayoutUtilities', () => {
    test('resolves round ticks from 0 to above the highest value', () => {
        expect(BarChartLayoutUtilities.resolveTicks(0, 1400, 4)).toEqual({ values: [0, 500, 1000, 1500], step: 500 });
    });

    test('resolves ticks below 0 for negative values', () => {
        expect(BarChartLayoutUtilities.resolveTicks(-250, 1500, 4)).toEqual({ values: [-500, 0, 500, 1000, 1500], step: 500 });
    });

    test('resolves ticks of decimals without the errors of floating point', () => {
        expect(BarChartLayoutUtilities.resolveTicks(0, 0.7, 4)).toEqual({ values: [0, 0.2, 0.4, 0.6, 0.8], step: 0.2 });
    });

    test('resolves the round step closest to the number of steps asked for', () => {
        expect(BarChartLayoutUtilities.resolveTicks(0, 8400, 4)).toEqual({ values: [0, 2000, 4000, 6000, 8000, 10000], step: 2000 });
    });

    test('resolves a step for values that are all 0', () => {
        expect(BarChartLayoutUtilities.resolveTicks(0, 0, 4)).toEqual({ values: [0, 0.2], step: 0.2 });
    });

    test('resolves a bar square on the baseline and rounded at its end', () => {
        expect(BarChartLayoutUtilities.resolveBarPath(10, 20, 100, 40, 4)).toBe('M 10 100 V 44 Q 10 40 14 40 H 26 Q 30 40 30 44 V 100 Z');
    });

    test('resolves a negative bar rounded at its lower end', () => {
        expect(BarChartLayoutUtilities.resolveBarPath(10, 20, 100, 140, 4)).toBe('M 10 100 V 136 Q 10 140 14 140 H 26 Q 30 140 30 136 V 100 Z');
    });

    test('rounds a short bar by no more than its height, and draws nothing for no height', () => {
        expect(BarChartLayoutUtilities.resolveBarPath(10, 20, 100, 98, 4)).toBe('M 10 100 V 100 Q 10 98 12 98 H 28 Q 30 98 30 100 V 100 Z');
        expect(BarChartLayoutUtilities.resolveBarPath(10, 20, 100, 100, 4)).toBe('');
    });
});