import { ChartTicks } from './chart-ticks.model';

/**
 * Resolves the geometry of a bar chart: the ticks of its value axis and the shape of a bar.
 */
export abstract class BarChartLayoutUtilities {
    /**
     * Resolves round ticks that span the values and 0, about as many as asked for: steps of 1, 2 or 5 times a power of
     * ten, like 0, 500, 1,000 and 1,500.
     * @param min - The lowest value.
     * @param max - The highest value.
     * @param count - About how many steps the axis has.
     * @returns The ticks.
     */
    static resolveTicks(min: number, max: number, count: number): ChartTicks {
        const low: number = Math.min(0, min);
        const high: number = Math.max(0, max);
        // an axis of nothing but zeros still has a step, so its bars stand on a baseline
        const span: number = high - low || 1;
        const rough: number = span / count;
        const magnitude: number = 10 ** Math.floor(Math.log10(rough));
        // the round step whose number of steps is closest to the one asked for
        const step: number = [1, 2, 5, 10]
            .map(factor => factor * magnitude)
            .reduce((best, candidate) => Math.abs(span / candidate - count) < Math.abs(span / best - count) ? candidate : best);
        const first: number = Math.floor(low / step);
        const last: number = Math.max(Math.ceil(high / step), first + 1);
        // rounded to the decimals of the step, as 0.1 * 3 is not 0.3 in floating point
        const decimals: number = Math.max(0, -Math.floor(Math.log10(step)));
        const values: number[] = Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toFixed(decimals)));
        return { values, step };
    }

    /**
     * Resolves the svg path of a bar: square where it stands on the baseline, its end rounded.
     * @param x - The left edge.
     * @param width - The width.
     * @param baseline - The y of the baseline.
     * @param end - The y of the end of the bar, above the baseline for a positive value, below it for a negative one.
     * @param radius - The radius of the corners of the end, made smaller for a bar too narrow or too short for it.
     * @returns The path, empty for a bar of no height.
     */
    static resolveBarPath(x: number, width: number, baseline: number, end: number, radius: number): string {
        const height: number = Math.abs(baseline - end);
        if (height === 0 || width <= 0) {
            return '';
        }
        const corner: number = Math.min(radius, width / 2, height);
        // the direction from the baseline to the end: up for a positive value, which is a smaller y
        const direction: number = end < baseline ? 1 : -1;
        const right: number = x + width;
        return [
            `M ${x} ${baseline}`,
            `V ${end + direction * corner}`,
            `Q ${x} ${end} ${x + corner} ${end}`,
            `H ${right - corner}`,
            `Q ${right} ${end} ${right} ${end + direction * corner}`,
            `V ${baseline}`,
            'Z'
        ].join(' ');
    }
}
