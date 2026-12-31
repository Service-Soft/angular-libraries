/**
 * A tick of the value axis of a chart as it is drawn.
 */
export type ChartTick = {
    /**
     * Its y.
     */
    y: number,
    /**
     * Its value written out, like '1,500'.
     */
    label: string,
    /**
     * Whether it is the baseline at 0.
     */
    zero: boolean
};
