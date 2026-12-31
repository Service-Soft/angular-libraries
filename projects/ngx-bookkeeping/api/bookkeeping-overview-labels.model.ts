/**
 * The texts of the overview of the books, the revenue, the expenses and the result of a fiscal year and its months, of
 * `@service-soft/ngx-bookkeeping/overview`, to translate them.
 */
export type BookkeepingOverviewLabels = {
    /**
     * The revenue, a metric and a series of the chart.
     */
    revenue: string,
    /**
     * The expenses, a metric and a series of the chart.
     */
    expenses: string,
    /**
     * The result of the fiscal year, its revenue less its expenses.
     */
    result: string,
    /**
     * The result of the month of today, while it is in the fiscal year that shows.
     */
    resultThisMonth: string,
    /**
     * What the months of the chart are, the header of their column in its table.
     */
    month: string,
    /**
     * What the chart shows, which screen readers read and its table states as its caption.
     */
    chart: (fiscalYear: string) => string,
    /**
     * The hint below the metrics of the fiscal year, which year they add up.
     */
    fiscalYearHint: (fiscalYear: string) => string
};