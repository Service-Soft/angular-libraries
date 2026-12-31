/**
 * The ticks of the value axis of a chart: its values, from the lowest to the highest, and the step between them.
 */
export type ChartTicks = {
    /**
     * The values of the ticks, a multiple of the step each, 0 among them.
     */
    values: number[],
    /**
     * The step between two ticks, 1, 2 or 5 times a power of ten.
     */
    step: number
};
