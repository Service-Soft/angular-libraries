import { TestBed } from '@angular/core/testing';
import { PROJECTS_CONFIG, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { beforeEach, describe, expect, test } from 'vitest';
import { TaskRecurrenceModel } from 'zibri-contract';

import { RECURRING_TASKS } from '../fixtures/projects.fixtures';
import { RecurringTask } from './recurring-task.entity';
import { RecurringTaskUtilities } from './recurring-task.utilities';

let labels: RecurringTasksLabels;

function resolveSummary(recurrence: TaskRecurrenceModel, locale: string = 'en-US'): string {
    return RecurringTaskUtilities.resolveSummary(recurrence, labels, locale);
}

describe('RecurringTaskUtilities', () => {
    beforeEach(() => {
        labels = TestBed.inject(PROJECTS_CONFIG).labels.recurringTasks;
    });

    test('writes the recurrences of the fixtures in words', () => {
        expect(RECURRING_TASKS.map(task => resolveSummary(task.recurrence))).toEqual([
            'Every week, on Monday and Friday',
            'Every year, in July, on day 31',
            'Every 3 months, on the last day'
        ]);
    });

    test('writes a single unit and several of them', () => {
        expect(resolveSummary({ every: 1, unit: 'day' })).toBe('Every day');
        expect(resolveSummary({ every: 2, unit: 'day' })).toBe('Every 2 days');
        expect(resolveSummary({ every: 2, unit: 'week' })).toBe('Every 2 weeks');
        expect(resolveSummary({ every: 1, unit: 'month' })).toBe('Every month');
        expect(resolveSummary({ every: 10, unit: 'year' })).toBe('Every 10 years');
    });

    test('writes the weekdays from Monday, and the names of weekdays and months in the locale', () => {
        expect(resolveSummary({ every: 1, unit: 'week', weekdays: [0, 3, 1] })).toBe('Every week, on Monday, Wednesday, and Sunday');
        expect(resolveSummary({ every: 1, unit: 'week', weekdays: [1, 5] }, 'de-DE')).toBe('Every week, on Montag und Freitag');
        expect(resolveSummary({ every: 1, unit: 'year', month: 3, dayOfMonth: 1 }, 'de-DE')).toBe('Every year, in März, on day 1');
    });

    test('leaves out what the api answers as null or empty, and what doesn\'t belong to the unit', () => {
        expect(resolveSummary({ every: 1, unit: 'week', weekdays: [] })).toBe('Every week');
        // eslint-disable-next-line unicorn/no-null -- what the api answers for a value a recurrence doesn't have
        expect(resolveSummary({ every: 1, unit: 'week', weekdays: null, dayOfMonth: null, month: null })).toBe('Every week');
        expect(resolveSummary({ every: 1, unit: 'day', weekdays: [1], dayOfMonth: 5, month: 7 })).toBe('Every day');
        expect(resolveSummary({ every: 1, unit: 'week', dayOfMonth: 5, month: 7 })).toBe('Every week');
        expect(resolveSummary({ every: 1, unit: 'month', weekdays: [1], month: 7, dayOfMonth: 15 })).toBe('Every month, on day 15');
        expect(resolveSummary({ every: 1, unit: 'year', month: 12 })).toBe('Every year, in December');
        expect(resolveSummary({ every: 1, unit: 'year', dayOfMonth: -1 })).toBe('Every year, on the last day');
    });

    test('writes the recurrence with the labels given', () => {
        const german: RecurringTasksLabels = { ...labels, everyUnit: { ...labels.everyUnit, month: 'Jeden Monat' }, onLastDayOfMonth: 'am letzten Tag' };

        expect(RecurringTaskUtilities.resolveSummary({ every: 1, unit: 'month', dayOfMonth: -1 }, german, 'de-DE')).toBe('Jeden Monat, am letzten Tag');
    });

    test('turns a recurring task of the api into the one of the form and back, with the last day of the month as -1', () => {
        const report: RecurringTask = RecurringTaskUtilities.resolveRecurringTask(RECURRING_TASKS[2] ?? RECURRING_TASKS[0]);

        expect(report.recurrence).toMatchObject({ every: 3, unit: 'month', dayOfMonth: undefined, lastDayOfMonth: true, weekdays: [] });
        // the days of the api are the same dates wherever the browser is
        expect(report.startsOn).toEqual(new Date(2027, 0, 1));
        expect(report.paused).toBe(false);
        /* eslint-disable unicorn/no-null -- the api clears what is null */
        expect(RecurringTaskUtilities.resolveModel(report)).toEqual({
            title: 'Send the report to the customer',
            description: null,
            recurrence: { every: 3, unit: 'month', weekdays: null, dayOfMonth: -1, month: null, until: '2028-12-31', count: null },
            startsOn: '2027-01-01',
            timezone: 'Europe/Berlin',
            leadTimeInDays: 14,
            nonWorkingDay: null
        });
        /* eslint-enable unicorn/no-null */
    });
});