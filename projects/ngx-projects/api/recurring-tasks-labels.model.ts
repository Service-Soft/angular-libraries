import { NonWorkingDayRule, RecurrenceUnit } from 'zibri-contract';

/**
 * The texts of the recurring tasks of a project, to translate them.
 */
export type RecurringTasksLabels = {
    /**
     * The heading of the recurring tasks.
     */
    recurringTasks: string,
    /**
     * What the view says while there is no recurring task.
     */
    noRecurringTasks: string,
    /**
     * The heading and the button of the form that adds a recurring task.
     */
    create: string,
    /**
     * The heading of the form that changes a recurring task.
     */
    change: string,
    /**
     * The title of each occurrence.
     */
    title: string,
    /**
     * The description of each occurrence.
     */
    description: string,
    /**
     * How many units lie between two occurrences.
     */
    every: string,
    /**
     * The unit of the recurrence.
     */
    unit: string,
    /**
     * What each unit is called in the select, like 'Weeks'.
     */
    units: Record<RecurrenceUnit, string>,
    /**
     * The weekdays of a weekly recurrence.
     */
    weekdays: string,
    /**
     * The day of the month of a monthly or yearly recurrence.
     */
    dayOfMonth: string,
    /**
     * The hint of the day of the month.
     */
    dayOfMonthHint: string,
    /**
     * The checkbox of a recurrence on the last day of the month.
     */
    lastDayOfMonth: string,
    /**
     * The month of a yearly recurrence.
     */
    month: string,
    /**
     * The first day an occurrence may fall on.
     */
    startsOn: string,
    /**
     * The last day an occurrence may fall on.
     */
    until: string,
    /**
     * The most occurrences.
     */
    count: string,
    /**
     * The time zone whose day decides when an occurrence is created.
     */
    timezone: string,
    /**
     * How many days before its due date an occurrence is created.
     */
    leadTime: string,
    /**
     * What happens to a due date on a day that isn't a working day.
     */
    nonWorkingDay: string,
    /**
     * The option of the rule that takes the one of the calendar of the project.
     */
    projectRule: string,
    /**
     * What each rule is called.
     */
    rules: Record<NonWorkingDayRule, string>,
    /**
     * The fields of when a recurring task is due, and the header of the column that says it in words.
     */
    recurrence: string,
    /**
     * The header of the column that says from and until when a recurring task creates its occurrences.
     */
    activePeriod: string,
    /**
     * The header of the column that says whether a recurring task is paused.
     */
    status: string,
    /**
     * The badge of a paused recurring task.
     */
    paused: string,
    /**
     * The button that pauses a recurring task.
     */
    pause: string,
    /**
     * The button that brings a paused recurring task back.
     */
    resume: string,
    /**
     * The question before deleting a recurring task.
     */
    deleteQuestion: string,
    /**
     * What deleting a recurring task does, asked before.
     */
    deleteWarning: string,
    /**
     * A recurrence of every one unit, like 'Every week'.
     */
    everyUnit: Record<RecurrenceUnit, string>,
    /**
     * A recurrence of several units, like 'Every 3 months'.
     */
    everyUnits: Record<RecurrenceUnit, (every: number) => string>,
    /**
     * The weekdays of a recurrence, from their names.
     */
    onWeekdays: (weekdays: string) => string,
    /**
     * The day of the month of a recurrence.
     */
    onDayOfMonth: (day: number) => string,
    /**
     * A recurrence on the last day of the month.
     */
    onLastDayOfMonth: string,
    /**
     * The month of a recurrence, from its name.
     */
    inMonth: (month: string) => string,
    /**
     * When the occurrences start and end, from the days.
     */
    period: (from: string, until: string | undefined) => string,
    /**
     * How long before its due date an occurrence is created.
     */
    createdAhead: (days: number) => string,
    /**
     * What screen readers hear once a recurring task was saved.
     */
    saved: (title: string) => string
};