/**
 * The value of a range filter of ui-table, both bounds included. Either may be left out, but never both: a filter
 * without either is no filter.
 */
export type TableFilterRange<V> = {
    /**
     * The smallest value a row may have.
     */
    from?: V,
    /**
     * The largest value a row may have. The end of a date range is the end of its last day.
     */
    to?: V
};