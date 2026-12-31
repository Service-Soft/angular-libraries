import { ChartPalette } from '@service-soft/ui/chart';

/**
 * The values a bar chart uses when its inputs are not set, and its texts.
 */
export type BarChartConfig = {
    /**
     * The height of the plot in px, without the legend and the table.
     */
    height: number,
    /**
     * How the values are written, like `{ style: 'currency', currency: 'EUR' }`. The axis writes them without fraction
     * digits where they are whole, and compact from 10,000 on, like '20K'.
     */
    format: Intl.NumberFormatOptions,
    /**
     * The palette, or the name of one of provideChartConfig. Undefined for the one the chart config names.
     */
    palette: ChartPalette | string | undefined,
    /**
     * The label of the details that show the values as a table.
     */
    tableLabel: string
};
