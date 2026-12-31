import { ResponsiveValues } from './responsive-values.model';

/**
 * The value of an input that can differ by the width of the screen: one value for every width, or its values by
 * breakpoint, like `{ default: true, md: false }`. Only for values that are no objects, which tells the two apart.
 */
export type ResponsiveValue<T extends string | number | boolean> = T | ResponsiveValues<T>;