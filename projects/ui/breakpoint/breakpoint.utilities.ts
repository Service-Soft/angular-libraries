import { booleanAttribute } from '@angular/core';

import { BreakpointSegment } from './breakpoint-segment.model';
import { BreakpointStart } from './breakpoint-start.type';
import { Breakpoint } from './breakpoint.type';
import { ResponsiveValue } from './responsive-value.type';

// from the smallest up, the order the values of a breakpoint override the ones before.
const BREAKPOINTS: Breakpoint[] = ['sm', 'md', 'lg', 'xl', '2xl'];

// complete classes rather than built from the breakpoint, so the Tailwind of the app finds them in the build of ui.
// Media queries rather than a measurement in the browser: the server already renders the one of the current width, so
// a page built ahead of time doesn't change once it loads.
const HIDDEN_BELOW_CLASSES: Record<Breakpoint, string> = {
    sm: 'max-sm:hidden',
    md: 'max-md:hidden',
    lg: 'max-lg:hidden',
    xl: 'max-xl:hidden',
    '2xl': 'max-2xl:hidden'
};

const HIDDEN_FROM_CLASSES: Record<Breakpoint, string> = {
    sm: 'sm:hidden',
    md: 'md:hidden',
    lg: 'lg:hidden',
    xl: 'xl:hidden',
    '2xl': '2xl:hidden'
};

/**
 * Inputs that differ by the width of the screen, like a compact component on a phone only. A component renders what
 * differs once for each range of widths that resolveSegments gives, in an element with the classes of the range, and
 * resolves the values in it with resolveValue. Only the range of the current width shows, which hides the others from
 * screen readers as well. Without values by breakpoint, it is rendered once.
 */
export class BreakpointUtilities {
    /**
     * The ranges of widths of the screen in which none of the values changes, from the smallest up, each with the
     * classes that hide an element outside of it. Their `hidden` comes after the display classes of Tailwind, so they
     * go on an element whose display doesn't change by breakpoint itself.
     * @param values - The responsive values of the component.
     * @returns The ranges, one of every width when no value differs by breakpoint.
     */
    static resolveSegments(...values: ResponsiveValue<string | number | boolean>[]): BreakpointSegment[] {
        // a breakpoint starts a range only where a value changes, so equal values don't render twice
        const starts: Breakpoint[] = BREAKPOINTS.filter((breakpoint, index) => {
            const previous: BreakpointStart = BREAKPOINTS[index - 1] ?? 'default';
            return values.some(value => this.resolveValue(value, breakpoint) !== this.resolveValue(value, previous));
        });
        return [undefined, ...starts].map((start, index) => {
            const end: Breakpoint | undefined = starts[index];
            const classes: string[] = [
                start == undefined ? '' : HIDDEN_BELOW_CLASSES[start],
                end == undefined ? '' : HIDDEN_FROM_CLASSES[end]
            ];
            return { from: start ?? 'default', classes: classes.filter(value => value !== '').join(' ') };
        });
    }

    /**
     * The value from a breakpoint on: the one of the breakpoint, or of the closest one below it that is set.
     * @param value - One value for every width, or its values by breakpoint.
     * @param from - Where the range of widths starts, like the from of a BreakpointSegment.
     * @returns The value in that range.
     */
    static resolveValue<T extends string | number | boolean>(value: ResponsiveValue<T>, from: BreakpointStart): T {
        if (typeof value !== 'object') {
            return value;
        }
        const count: number = from === 'default' ? 0 : BREAKPOINTS.indexOf(from) + 1;
        return BREAKPOINTS.slice(0, count).reduce<T>((resolved, breakpoint) => value[breakpoint] ?? resolved, value.default);
    }

    /**
     * The transform of a boolean input that can differ by the width of the screen, like booleanAttribute of Angular:
     * values by breakpoint stay as they are, and an attribute without a value, like `compact`, is true.
     * @param value - What the input is set to.
     * @returns The value of the input.
     */
    static resolveBooleanAttribute(value: ResponsiveValue<boolean> | string | null | undefined): ResponsiveValue<boolean> {
        return typeof value === 'object' && value != undefined ? value : booleanAttribute(value);
    }
}