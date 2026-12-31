/**
 * A key figure of the overview as it shows.
 */
export type OverviewMetric = {
    /**
     * What it is, like 'Revenue'.
     */
    label: string,
    /**
     * The amount.
     */
    value: number,
    /**
     * What it adds up, like 'Fiscal year 2026'.
     */
    hint: string
};