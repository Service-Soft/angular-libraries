/**
 * A fiscal year as the table of the fiscal years shows it.
 */
export type FiscalYearRowView = {
    /**
     * The id of the fiscal year.
     */
    id: string,
    /**
     * What it is called, like '2026'.
     */
    label: string,
    /**
     * Its first day, formatted.
     */
    start: string,
    /**
     * Its last day, formatted.
     */
    end: string,
    /**
     * Whether it is open, or when it was closed.
     */
    status: string
};
