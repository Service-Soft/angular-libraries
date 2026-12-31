/**
 * A palette that runs from one color to another, like from red to green: `{ from: 'var(--color-error)', to:
 * 'var(--color-success)', steps: 11 }`, which mixes them in steps of 10 %. Each series takes the next step. Without
 * `steps`, the gradient is spread over the series a chart has, the first `from` and the last `to`.
 */
export type ChartGradient = {
    /**
     * The color of the first series, any css color, like a token: `var(--color-error)`.
     */
    from: string,
    /**
     * The color of the last step.
     */
    to: string,
    /**
     * How many colors the gradient has, `from` and `to` included, like 11 for steps of 10 %. Undefined for as many as
     * the chart has series.
     */
    steps?: number
};