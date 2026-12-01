import { describe, expect, test } from 'vitest';

import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';

const DAY_FORMAT: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };

describe('BookkeepingDayUtilities', () => {
    test('keeps the day of a date input as the same day at midnight UTC, and back', () => {
        const day: Date = BookkeepingDayUtilities.resolveDay(new Date(2026, 2, 31, 23, 30));

        expect(day.toISOString()).toBe('2026-03-31T00:00:00.000Z');
        expect(BookkeepingDayUtilities.resolveLocalDate(day)).toEqual(new Date(2026, 2, 31));
        expect(BookkeepingDayUtilities.getQueryValue(day)).toBe('2026-03-31');
        expect(BookkeepingDayUtilities.resolveNextDay(day).toISOString()).toBe('2026-04-01T00:00:00.000Z');
    });

    test('writes a day in the language of the app, the same day in every time zone', () => {
        const day: Date = new Date('2026-03-31T00:00:00.000Z');

        expect(BookkeepingDayUtilities.format(day, DAY_FORMAT, 'en-US')).toBe('03/31/2026');
        expect(BookkeepingDayUtilities.format(day, DAY_FORMAT, 'de')).toBe('31.03.2026');
    });

    test('writes a moment with its time where the user is', () => {
        // a moment of the local day, which a day in UTC would write as the day before or after in some time zones
        const moment: Date = new Date(2026, 2, 31, 14, 30);

        expect(BookkeepingDayUtilities.formatMoment(moment, DAY_FORMAT, 'en-US')).toBe('03/31/2026, 02:30 PM');
        expect(BookkeepingDayUtilities.formatMoment(moment, DAY_FORMAT, 'de')).toBe('31.03.2026, 14:30');
    });

    test('ends a year from a day the day before the same day a year later', () => {
        expect(BookkeepingDayUtilities.resolveYearEnd(new Date('2027-01-01T00:00:00.000Z')).toISOString()).toBe('2027-12-31T00:00:00.000Z');
        expect(BookkeepingDayUtilities.resolveYearEnd(new Date('2026-07-01T00:00:00.000Z')).toISOString()).toBe('2027-06-30T00:00:00.000Z');
    });
});
