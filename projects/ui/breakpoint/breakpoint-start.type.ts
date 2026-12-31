import { Breakpoint } from './breakpoint.type';

/**
 * Where a range of widths of the screen starts: at a breakpoint, or at no width at all, the default of a
 * ResponsiveValue, like on a phone.
 */
export type BreakpointStart = 'default' | Breakpoint;