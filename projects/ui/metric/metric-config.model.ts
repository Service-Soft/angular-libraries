/**
 * The values a metric uses when its inputs are not set.
 */
export type MetricConfig = {
    /**
     * How the value is written, like `{ style: 'currency', currency: 'EUR' }`.
     */
    format: Intl.NumberFormatOptions
};