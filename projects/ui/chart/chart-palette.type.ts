import { ChartGradient } from './chart-gradient.model';

/**
 * The colors a chart gives its series one after the other, unless a series names its own: a list of css colors, like
 * `['var(--color-chart-brand-1)', 'var(--color-chart-2)']`, or a gradient. Series keep their place in it, so a series
 * keeps its color as long as it keeps its place among the series of the chart.
 */
export type ChartPalette = string[] | ChartGradient;