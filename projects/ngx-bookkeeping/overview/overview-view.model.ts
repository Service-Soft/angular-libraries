import { BarChartSeries } from '@service-soft/ui/bar-chart';

import { OverviewMetric } from './overview-metric.model';

/**
 * The overview of a fiscal year as it shows: its key figures and the chart of its months.
 */
export type OverviewView = {
    /**
     * The key figures, the sums of the fiscal year and the result of the month of today while it is in it.
     */
    metrics: OverviewMetric[],
    /**
     * What the chart shows, like 'Revenue and expenses 2026'.
     */
    chartLabel: string,
    /**
     * The months, like 'Jan'.
     */
    months: string[],
    /**
     * The revenue and the expenses of each month.
     */
    series: BarChartSeries[]
};