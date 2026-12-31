/**
 * When what an expense or an entry books was done, which decides the fiscal year it counts in, as the date inputs of ui
 * hold it: each day at midnight in the time zone of the browser.
 */
export type BookkeepingPerformancePeriod = {
    /**
     * The first day.
     */
    performanceStart?: Date,
    /**
     * The last day, empty for something done on one day.
     */
    performanceEnd?: Date
};
