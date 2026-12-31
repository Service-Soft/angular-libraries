import { ChartPalette } from './chart-palette.type';

/**
 * The palettes of the charts, and the one they use unless they name another.
 */
export type ChartConfig = {
    /**
     * The palettes by name. `default` starts with the two brand colors and goes on with six categorical ones,
     * `categorical` has the eight categorical colors without the brand and `brand` the two brand colors alone. Each
     * is in an order that keeps neighbouring series apart for readers who can't tell red from green. Palettes of your
     * own are added to them, and one of the same name replaces it.
     */
    palettes: Record<string, ChartPalette>,
    /**
     * The name of the palette a chart uses unless it names another.
     */
    palette: string
};