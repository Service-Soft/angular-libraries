import { BreakpointStart } from './breakpoint-start.type';

/**
 * A range of widths of the screen in which the responsive values of a component stay the same.
 */
export type BreakpointSegment = {
    /**
     * Where the range starts, which resolves the values in it with BreakpointUtilities.resolveValue.
     */
    from: BreakpointStart,
    /**
     * The tailwind classes that hide an element outside of the range, empty for a range of every width.
     */
    classes: string
};