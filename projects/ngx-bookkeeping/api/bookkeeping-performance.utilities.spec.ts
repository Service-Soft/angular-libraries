import { describe, expect, it } from 'vitest';

import { BookkeepingPerformanceUtilities } from './bookkeeping-performance.utilities';

describe('BookkeepingPerformanceUtilities', () => {
    const [july, june]: Date[] = [new Date(2026, 6, 1), new Date(2027, 5, 30)];

    it('takes both days of a form as days of the books, and one alone as both', () => {
        expect(BookkeepingPerformanceUtilities.resolveDays({ performanceStart: july, performanceEnd: june })).toEqual({
            performanceStart: new Date('2026-07-01T00:00:00.000Z'),
            performanceEnd: new Date('2027-06-30T00:00:00.000Z')
        });
        expect(BookkeepingPerformanceUtilities.resolveDays({ performanceStart: july })).toEqual({
            performanceStart: new Date('2026-07-01T00:00:00.000Z'),
            performanceEnd: new Date('2026-07-01T00:00:00.000Z')
        });
        // eslint-disable-next-line unicorn/no-null -- the api takes null for none
        expect(BookkeepingPerformanceUtilities.resolveDays({})).toEqual({ performanceStart: null, performanceEnd: null });
    });

    it('judges the VAT by the last day of the work, or by the document while none is said', () => {
        const document: Date = new Date(2026, 4, 20);
        expect(BookkeepingPerformanceUtilities.resolvePerformedOn({ performanceStart: july, performanceEnd: june }, document))
            .toEqual(new Date('2027-06-30T00:00:00.000Z'));
        expect(BookkeepingPerformanceUtilities.resolvePerformedOn({ performanceStart: july }, document)).toEqual(new Date('2026-07-01T00:00:00.000Z'));
        expect(BookkeepingPerformanceUtilities.resolvePerformedOn({}, document)).toEqual(new Date('2026-05-20T00:00:00.000Z'));
        expect(BookkeepingPerformanceUtilities.resolvePerformedOn({}, undefined)).toBeUndefined();
    });

    it('shows the last day only of something longer than a day', () => {
        const day: Date = new Date('2026-07-01T00:00:00.000Z');

        expect(BookkeepingPerformanceUtilities.resolveLocalPeriod({ performanceStart: day, performanceEnd: day })).toEqual({ performanceStart: july });
        expect(BookkeepingPerformanceUtilities.resolveLocalPeriod({ performanceStart: day, performanceEnd: new Date('2027-06-30T00:00:00.000Z') }))
            .toEqual({ performanceStart: july, performanceEnd: june });
        expect(BookkeepingPerformanceUtilities.resolveLocalPeriod({})).toEqual({});
    });

    it('refuses a last day before the first one or without it', () => {
        expect(BookkeepingPerformanceUtilities.isEndInvalid({ performanceStart: june, performanceEnd: july })).toBe(true);
        expect(BookkeepingPerformanceUtilities.isEndInvalid({ performanceEnd: july })).toBe(true);
        expect(BookkeepingPerformanceUtilities.isEndInvalid({ performanceStart: july, performanceEnd: july })).toBe(false);
        expect(BookkeepingPerformanceUtilities.isEndInvalid({ performanceStart: july })).toBe(false);
    });
});
