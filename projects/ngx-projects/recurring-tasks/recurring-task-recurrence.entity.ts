import { inject, LOCALE_ID } from '@angular/core';
import { NumberOption, Property, StringOption } from '@service-soft/ngx-entity/entity';
import { PROJECTS_CONFIG, ProjectDayUtilities, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { RECURRENCE_UNITS, RecurrenceUnit } from 'zibri-contract';

/**
 * When a recurring task is due, as its form changes it: every so many days, weeks, months or years, on the weekdays,
 * month and day of the month its unit takes, until a last day or for at most so many times. The RecurringTaskService
 * turns it into the recurrence of the api, where the last day of the month is the day -1. Its texts are the ones of
 * provideProjectsConfig.
 */
export class RecurringTaskRecurrence {
    /**
     * How many units lie between two occurrences.
     */
    @Property.number({ displayName: () => getLabels().every, format: 'integer', min: 1, default: 1, position: { row: 1, order: 1 } })
    every!: number;

    /**
     * The unit of the recurrence.
     */
    @Property.string({
        displayName: () => getLabels().unit,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(resolveUnitOptions()),
        restrictToOptions: true,
        default: 'year',
        position: { row: 1, order: 2 }
    })
    unit!: RecurrenceUnit;

    /**
     * The weekdays of a weekly recurrence, 0 for Sunday to 6 for Saturday. None for the weekday of the first day.
     */
    @Property.custom({
        displayName: () => getLabels().weekdays,
        component: async () => (await import('./recurring-task-weekdays-field.component')).RecurringTaskWeekdaysFieldComponent,
        required: false,
        display: recurrence => recurrence.unit === 'week',
        default: () => [],
        defaultWidths: [12, 12, 12],
        position: { row: 2 }
    })
    weekdays!: number[];

    /**
     * The month of a yearly recurrence, 1 for January, or undefined for the one of the first day.
     */
    @Property.number({
        displayName: () => getLabels().month,
        loadOptions: async () => await Promise.resolve(resolveMonthOptions()),
        required: false,
        display: recurrence => recurrence.unit === 'year',
        position: { row: 3 }
    })
    month?: number;

    /**
     * The day of the month of a monthly or yearly recurrence, or undefined for the one of the first day.
     */
    @Property.number({
        displayName: () => getLabels().dayOfMonth,
        description: () => getLabels().dayOfMonthHint,
        format: 'integer',
        min: 1,
        max: 31,
        required: false,
        display: recurrence => isMonthly(recurrence),
        readonly: recurrence => recurrence.lastDayOfMonth === true,
        // next to whether it is the last day, which takes its place
        position: { row: 4, order: 1 }
    })
    dayOfMonth?: number;

    /**
     * Whether a monthly or yearly recurrence is due on the last day of the month, in place of dayOfMonth.
     */
    @Property.boolean({
        displayName: () => getLabels().lastDayOfMonth,
        display: recurrence => isMonthly(recurrence),
        position: { row: 4, order: 2 }
    })
    lastDayOfMonth!: boolean;

    /**
     * The last day an occurrence may fall on, or undefined.
     */
    @Property.date({ displayName: () => getLabels().until, required: false })
    until?: Date;

    /**
     * The most occurrences, or undefined.
     */
    @Property.number({ displayName: () => getLabels().count, format: 'integer', min: 1, required: false })
    count?: number;
}

/**
 * Gets the texts of the recurring tasks of the app, as a text of the form runs in its injection context.
 * @returns The texts.
 */
function getLabels(): RecurringTasksLabels {
    return inject(PROJECTS_CONFIG).labels.recurringTasks;
}

/**
 * Whether a recurrence takes a day of the month.
 * @param recurrence - The values of the recurrence.
 * @returns Whether it repeats in months or years.
 */
function isMonthly(recurrence: Partial<RecurringTaskRecurrence>): boolean {
    return recurrence.unit === 'month' || recurrence.unit === 'year';
}

/**
 * Resolves the units a recurrence repeats in, in the injection context of the field.
 * @returns The units, named like 'Weeks'.
 */
function resolveUnitOptions(): StringOption[] {
    const labels: RecurringTasksLabels = getLabels();
    return RECURRENCE_UNITS.map(unit => ({ label: labels.units[unit], value: unit }));
}

/**
 * Resolves the months of a yearly recurrence, in the injection context of the field.
 * @returns The months, named in the language of the app.
 */
function resolveMonthOptions(): NumberOption[] {
    const locale: string = inject(LOCALE_ID);
    return Array.from({ length: 12 }, (_, index) => ({ label: ProjectDayUtilities.getMonthName(index + 1, locale), value: index + 1 }));
}