import { describe, expect, test } from 'vitest';

import { BreakpointUtilities } from './breakpoint.utilities';

describe('BreakpointUtilities', () => {
    test('is one range of every width without values by breakpoint', () => {
        expect(BreakpointUtilities.resolveSegments(true, 'short')).toEqual([{ from: 'default', classes: '' }]);
        expect(BreakpointUtilities.resolveSegments({ default: true }, { default: 'short', md: 'short' })).toEqual([{ from: 'default', classes: '' }]);
    });

    test('starts a range where a value changes, each hidden outside of it', () => {
        expect(BreakpointUtilities.resolveSegments({ default: true, md: false })).toEqual([
            { from: 'default', classes: 'md:hidden' },
            { from: 'md', classes: 'max-md:hidden' }
        ]);
        // the second value changes at lg, the first at sm, and its md repeats sm
        expect(BreakpointUtilities.resolveSegments({ default: 1, sm: 2, md: 2 }, { default: 'a', lg: 'b' })).toEqual([
            { from: 'default', classes: 'sm:hidden' },
            { from: 'sm', classes: 'max-sm:hidden lg:hidden' },
            { from: 'lg', classes: 'max-lg:hidden' }
        ]);
    });

    test('resolves a value from the closest breakpoint at or below the start of a range', () => {
        const value: { default: number, md: number, xl: number } = { default: 1, md: 2, xl: 3 };
        expect(BreakpointUtilities.resolveValue(value, 'default')).toBe(1);
        expect(BreakpointUtilities.resolveValue(value, 'sm')).toBe(1);
        expect(BreakpointUtilities.resolveValue(value, 'lg')).toBe(2);
        expect(BreakpointUtilities.resolveValue(value, '2xl')).toBe(3);
        expect(BreakpointUtilities.resolveValue(false, 'lg')).toBe(false);
    });

    test('transforms a boolean attribute and keeps values by breakpoint', () => {
        expect(BreakpointUtilities.resolveBooleanAttribute('')).toBe(true);
        expect(BreakpointUtilities.resolveBooleanAttribute('false')).toBe(false);
        expect(BreakpointUtilities.resolveBooleanAttribute(undefined)).toBe(false);
        expect(BreakpointUtilities.resolveBooleanAttribute({ default: true, md: false })).toEqual({ default: true, md: false });
    });
});