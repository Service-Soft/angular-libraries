import { InputDateRangeSide } from './input-date-range-side.type';

/**
 * The times the calendar of a date range offers for the side it chooses the time of.
 */
export type InputDateRangeTimePicker = {
    /**
     * The side.
     */
    side: InputDateRangeSide,
    /**
     * The name of the times, with the label of the side, like 'Choose a time, Pick-up'.
     */
    label: string,
    /**
     * The times of the day of the side, as 'HH:mm'.
     */
    times: readonly string[],
    /**
     * The time the side has, as 'HH:mm'.
     */
    time: string
};