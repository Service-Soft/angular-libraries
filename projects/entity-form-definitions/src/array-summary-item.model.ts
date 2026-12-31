/**
 * A value the summary of an array shows below its items, like the sum of their amounts.
 */
export type ArraySummaryItem = {
    /**
     * What the value is, like 'Total debit'.
     */
    label: string,
    /**
     * The value as it shows, like '120.00 €'.
     */
    value: string
};