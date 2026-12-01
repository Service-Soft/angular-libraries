import { describe, expect, test } from 'vitest';

import { ProjectDayUtilities } from './project-day.utilities';

describe('ProjectDayUtilities', () => {
    test('reads a day as the api takes it and as it answers it, its midnight UTC, as the same day', () => {
        expect(ProjectDayUtilities.getDayOf('2027-03-01')).toBe('2027-03-01');
        expect(ProjectDayUtilities.getDayOf('2027-03-01T00:00:00.000Z')).toBe('2027-03-01');
        expect(ProjectDayUtilities.getDate('2027-03-01T00:00:00.000Z')).toEqual(new Date(2027, 2, 1));
        expect(ProjectDayUtilities.formatDay('2027-03-01T00:00:00.000Z', { year: 'numeric', month: '2-digit', day: '2-digit' }, 'en-US')).toBe('03/01/2027');
    });

    test('gets the day of a date of an input, and the day it is', () => {
        expect(ProjectDayUtilities.getDay(new Date(2027, 2, 1, 23, 30))).toBe('2027-03-01');
        expect(ProjectDayUtilities.getToday()).toBe(ProjectDayUtilities.getDay(new Date()));
    });
});
