import { InputOption } from '@service-soft/ui/input';

/**
 * How a column of ui-table is filtered: by a text the user types, by one or several of a few options, like a status,
 * or by a range of numbers or dates.
 */
export type TableColumnFilter = {
    /**
     * A text, which the rows of the column contain.
     */
    type: 'text'
} | {
    /**
     * One of the options, whose value is the value of the filter.
     */
    type: 'select',
    /**
     * The options, by their label. The empty choice filters nothing.
     */
    options: InputOption<unknown>[]
} | {
    /**
     * Any of the options, whose values, in the order of the options, are the value of the filter. None filters nothing.
     */
    type: 'multiSelect',
    /**
     * The options, by their label.
     */
    options: InputOption<unknown>[]
} | {
    /**
     * A range of numbers, a TableFilterRange of the smallest and the largest value.
     */
    type: 'numberRange'
} | {
    /**
     * A range of days, a TableFilterRange from the start of the first day to the end of the last one.
     */
    type: 'dateRange'
};