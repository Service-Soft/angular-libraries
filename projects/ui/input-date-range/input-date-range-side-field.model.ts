import { InputDateRangeSide } from './input-date-range-side.type';

/**
 * The start or the end of a date range, as its part of the input shows it.
 */
export type InputDateRangeSideField = {
    /**
     * Which side it is.
     */
    side: InputDateRangeSide,
    /**
     * Its label, like 'Pick-up', which only screen readers read: the field shows the label of the range.
     */
    label: string,
    /**
     * The id of its label.
     */
    labelId: string,
    /**
     * The id of its native input. The one of the start is the one the label of the range points to.
     */
    inputId: string,
    /**
     * The ids its input is named by: the label of the range and its own.
     */
    labelledBy: string,
    /**
     * The name of its input in a form, from the name of the range and its side.
     */
    name: string | undefined,
    /**
     * The text of its input.
     */
    text: string
};