/**
 * A series of a bar chart: what it counts, and its value for each category, in their order.
 */
export type BarChartSeries = {
    /**
     * What the series counts, like 'Revenue', which its legend, its tooltip and its column of the table show.
     */
    name: string,
    /**
     * The value of each category, in the order of the categories, like the revenue of each month. Negative values are
     * drawn below the baseline.
     */
    values: number[],
    /**
     * The color of its bars, any css color, like a token: `var(--color-chart-6)`. Undefined for the next color of the
     * palette of the chart.
     */
    color?: string
};
