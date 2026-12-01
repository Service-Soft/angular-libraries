/**
 * A value of the calendar as it shows to a user who reads it.
 */
export type ProjectCalendarValueView = {
    /**
     * What the value is.
     */
    label: string,
    /**
     * The value that applies.
     */
    value: string,
    /**
     * Whether it is taken from above.
     */
    inherited: boolean
};