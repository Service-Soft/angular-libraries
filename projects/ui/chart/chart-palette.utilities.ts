import { ChartConfig } from './chart-config.model';
import { ChartPalette } from './chart-palette.type';

// set by the angular cli and false in production builds, which then leave out everything it guards.
declare const ngDevMode: unknown;

// what a series past the end of its palette is drawn in: the color of secondary text, a gray that names no series, as
// a palette never repeats a color, which would make two series look like one.
const PAST_PALETTE_COLOR: string = 'var(--color-on-surface-variant)';

/**
 * Resolves the colors of the series of a chart from a palette.
 */
export abstract class ChartPaletteUtilities {
    /**
     * Resolves the colors of the series of a chart, one after the other.
     * @param palette - The palette, or the name of one of the config.
     * @param count - How many series the chart has.
     * @param config - The config, with the palettes by name.
     * @returns A css color for each series. Series past the end of the palette get a gray, as a color is never
     * repeated; development builds throw instead, as does the name of a palette the config doesn't have.
     */
    static resolveColors(palette: ChartPalette | string, count: number, config: ChartConfig): string[] {
        const resolved: ChartPalette = this.resolvePalette(palette, config);
        const colors: string[] = Array.isArray(resolved)
            ? resolved.slice(0, count)
            : this.resolveGradient(resolved.from, resolved.to, resolved.steps ?? count).slice(0, count);
        if (colors.length < count) {
            if (typeof ngDevMode === 'undefined' || ngDevMode) {
                throw new Error(`The palette has ${colors.length} colors for the ${count} series of the chart.`);
            }
            colors.push(...Array.from({ length: count - colors.length }, () => PAST_PALETTE_COLOR));
        }
        return colors;
    }

    private static resolvePalette(palette: ChartPalette | string, config: ChartConfig): ChartPalette {
        if (typeof palette !== 'string') {
            return palette;
        }
        const named: ChartPalette | undefined = config.palettes[palette];
        if (named == undefined) {
            if (typeof ngDevMode === 'undefined' || ngDevMode) {
                throw new Error(`There is no chart palette "${palette}". Add it with provideChartConfig.`);
            }
            return config.palettes[config.palette] ?? [];
        }
        return named;
    }

    // mixed in oklab, where the steps look equally far apart, by the browser, so the colors may be tokens that differ
    // in each mode.
    private static resolveGradient(from: string, to: string, steps: number): string[] {
        if (steps === 1) {
            return [from];
        }
        return Array.from({ length: steps }, (_, step) => {
            const share: number = Math.round(step / (steps - 1) * 1000) / 10;
            return `color-mix(in oklab, ${from}, ${to} ${share}%)`;
        });
    }
}