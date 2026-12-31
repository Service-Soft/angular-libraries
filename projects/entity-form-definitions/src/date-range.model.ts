/**
 * A span of time from a start to an end, like a stay or a holiday: of dates where it is used, of ISO strings in a
 * definition.
 */
export type DateRange<D> = {
    /**
     * The first day, or the moment it starts.
     */
    start: D,
    /**
     * The last day, or the moment it ends.
     */
    end: D
};