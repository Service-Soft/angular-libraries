import { inject } from '@angular/core';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { AssigneeCalendarsChoice, AssigneeCalendarsUtilities, PROJECTS_CONFIG, ProjectsCommonLabels, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { NON_WORKING_DAY_RULES, NonWorkingDayRule, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { RecurringTaskRecurrence } from './recurring-task-recurrence.entity';

/**
 * A recurring task of a project, as the RecurringTaskService reads it for the table and the form of the recurring
 * tasks: the title and description of each occurrence, when it is due, from which day, the time zone whose days count,
 * how many days ahead an occurrence is created, and what happens to a due date on a day off. The days of the api are
 * dates of the browser. Its texts are the ones of provideProjectsConfig.
 */
export class RecurringTask {
    /**
     * The id of the recurring task.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The title of each occurrence.
     */
    @Property.string({
        displayName: () => getLabels().title,
        maxLength: ZIBRI_PROJECTS_LIMITS.TITLE_MAX_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    title!: string;

    /**
     * The description of each occurrence, as markdown, or undefined for none.
     */
    @Property.string({
        displayName: () => getLabels().description,
        description: () => inject(PROJECTS_CONFIG).labels.task.markdownHint,
        displayStyle: 'textarea',
        maxLength: ZIBRI_PROJECTS_LIMITS.DESCRIPTION_MAX_LENGTH,
        required: false,
        defaultWidths: [12, 12, 12]
    })
    description?: string;

    /**
     * When it is due.
     */
    @Property.object({ displayName: () => getLabels().recurrence, cls: () => RecurringTaskRecurrence })
    recurrence!: RecurringTaskRecurrence;

    /**
     * The first day an occurrence may fall on, which the periods are counted from.
     */
    @Property.date({ displayName: () => getLabels().startsOn })
    startsOn!: Date;

    /**
     * The time zone whose day it is today, which decides when an occurrence is created, the one of the browser at
     * first.
     */
    @Property.string({ displayName: () => getLabels().timezone, default: () => new Intl.DateTimeFormat().resolvedOptions().timeZone })
    timezone!: string;

    /**
     * How many days before its due date an occurrence is created.
     */
    @Property.number({ displayName: () => getLabels().leadTime, format: 'integer', min: 0, default: 14 })
    leadTimeInDays!: number;

    /**
     * What happens to a due date on a day off, or undefined for what the calendar of the project says.
     */
    @Property.string({
        displayName: () => getLabels().nonWorkingDay,
        placeholder: () => getLabels().projectRule,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(resolveRuleOptions()),
        restrictToOptions: true,
        required: false
    })
    nonWorkingDay?: NonWorkingDayRule;

    /**
     * Whether the due dates of its occurrences are written into the calendars of their assignees, or undefined for what
     * the calendar of the project says. Only shows where the api writes into them, see `assigneeCalendars` of
     * provideProjectsConfig.
     */
    @Property.string({
        displayName: () => getCommonLabels().assigneeCalendars,
        description: () => getCommonLabels().assigneeCalendarsHint,
        placeholder: () => getCommonLabels().projectAssigneeCalendars,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(AssigneeCalendarsUtilities.getOptions(getCommonLabels())),
        restrictToOptions: true,
        required: false,
        display: () => inject(PROJECTS_CONFIG).assigneeCalendars
    })
    assigneeCalendars?: AssigneeCalendarsChoice;

    // what the api answers beside.
    /**
     * The project its occurrences are created in.
     */
    projectId!: string;

    /**
     * Whether it is paused, so it creates no occurrence. The api pauses and resumes it on its own route.
     */
    @Property.boolean({ displayName: () => getLabels().paused, display: false, omitForCreate: true, omitForUpdate: true })
    paused!: boolean;
}

/**
 * Gets the texts of the recurring tasks of the app, as a text of the table and form runs in its injection context.
 * @returns The texts.
 */
function getLabels(): RecurringTasksLabels {
    return inject(PROJECTS_CONFIG).labels.recurringTasks;
}

/**
 * Resolves the rules of a due date on a day off, in the injection context of the field.
 * @returns The rules, named like 'Moves to the working day before'.
 */
function resolveRuleOptions(): StringOption[] {
    const labels: RecurringTasksLabels = getLabels();
    return NON_WORKING_DAY_RULES.map(rule => ({ label: labels.rules[rule], value: rule }));
}
/**
 * Gets the texts several views share, as a text of the table and form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): ProjectsCommonLabels {
    return inject(PROJECTS_CONFIG).labels.common;
}