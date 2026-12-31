import { inject } from '@angular/core';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { AssigneeCalendarsChoice, AssigneeCalendarsUtilities, PROJECTS_CONFIG, ProjectCalendarLabels, ProjectsCommonLabels } from '@service-soft/ngx-projects/api';
import { NON_WORKING_DAY_RULES, NonWorkingDayRule, ProjectCalendarSyncTargetModel, WorkingCalendarModel } from 'zibri-contract';

import { ProjectWorkingCalendarUtilities } from './project-working-calendar.utilities';

/**
 * The working calendar of a project or of the tenant as its form changes it, which the ProjectWorkingCalendarService
 * saves: what it sets itself, each value left empty taken from above, which the empty field says. Its texts are the
 * ones of provideProjectsConfig.
 */
export class ProjectWorkingCalendar {
    // what the form keeps beside its fields.
    /**
     * The id of the project, or undefined for the calendar of the tenant.
     */
    projectId?: string;

    /**
     * What applies from above, the project above or the tenant, which an empty field takes.
     */
    inherited!: WorkingCalendarModel;

    /**
     * The calendars the due dates can be written into: none, then the connections of the tenant. Empty where they
     * aren't chosen here, which leaves the field out.
     */
    calendarOptions!: StringOption[];

    /**
     * The working weekdays, 0 for Sunday to 6 for Saturday, which only show while they are taken from above.
     */
    @Property.custom({
        displayName: () => getLabels().workingWeekdays,
        component: async () => (await import('./project-calendar-weekdays-field.component')).ProjectCalendarWeekdaysFieldComponent,
        readonly: calendar => calendar.inheritWeekdays === true,
        defaultWidths: [9, 8, 12],
        position: { row: 1, order: 1 }
    })
    workingWeekdays!: number[];

    /**
     * Whether the working weekdays are taken from above, which shows them.
     */
    @Property.boolean({
        displayName: () => getLabels().inherit,
        change: calendar => calendar.inheritWeekdays === true && calendar.inherited != undefined
            ? { workingWeekdays: calendar.inherited.workingWeekdays }
            : {},
        defaultWidths: [3, 4, 12],
        position: { row: 1, order: 2 }
    })
    inheritWeekdays!: boolean;

    /**
     * The holiday calendar of your app whose holidays are days off, or undefined to take it from above.
     */
    @Property.string({
        displayName: () => getLabels().holidayCalendar,
        description: () => getLabels().holidayCalendarHint,
        required: false,
        placeholder: calendar => getLabels().inherited(calendar.inherited?.holidayCalendarId ?? getLabels().noHolidayCalendar),
        position: { row: 2, order: 1 }
    })
    holidayCalendarId?: string;

    /**
     * What happens to a due date on a day off, or undefined to take it from above.
     */
    @Property.string({
        displayName: () => getLabels().nonWorkingDay,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(resolveRuleOptions()),
        restrictToOptions: true,
        required: false,
        placeholder: calendar => calendar.inherited == undefined
            ? ''
            : getLabels().inherited(getLabels().rules[calendar.inherited.nonWorkingDay]),
        position: { row: 2, order: 2 }
    })
    nonWorkingDay?: NonWorkingDayRule;

    /**
     * The connection of the calendar the due dates are written into, `ProjectWorkingCalendarUtilities.NO_CALENDAR`
     * for none, or undefined to take it from above.
     */
    @Property.string({
        displayName: () => getLabels().calendarSync,
        displayStyle: 'dropdown',
        options: calendar => calendar.calendarOptions ?? [],
        restrictToOptions: true,
        required: false,
        display: calendar => (calendar.calendarOptions?.length ?? 0) > 0,
        placeholder: calendar => getLabels()
            .inherited(formatCalendarSync(calendar.inherited?.calendarSync, calendar.calendarOptions ?? [])),
        // a calendar chosen here starts at the path of the one from above
        change: calendar => calendar.calendarPath == undefined ? { calendarPath: calendar.inherited?.calendarSync?.calendarPath } : {},
        position: { row: 3, order: 1 }
    })
    calendarConnectionId?: string;

    /**
     * The path of the calendar on the server of its connection.
     */
    @Property.string({
        displayName: () => getLabels().calendarPath,
        description: () => getLabels().calendarPathHint,
        display: calendar => calendar.calendarConnectionId != undefined
            && calendar.calendarConnectionId !== ProjectWorkingCalendarUtilities.NO_CALENDAR,
        position: { row: 3, order: 2 }
    })
    calendarPath?: string;

    /**
     * Whether the due dates are written into the calendars of the assignees, or undefined to take it from above. Only
     * shows where the api writes into them, see `assigneeCalendars` of provideProjectsConfig.
     */
    @Property.string({
        displayName: () => getCommonLabels().assigneeCalendars,
        description: () => getCommonLabels().assigneeCalendarsHint,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(AssigneeCalendarsUtilities.getOptions(getCommonLabels())),
        restrictToOptions: true,
        required: false,
        display: () => inject(PROJECTS_CONFIG).assigneeCalendars,
        placeholder: calendar => getLabels()
            .inherited(getCommonLabels().assigneeCalendarsChoices[calendar.inherited?.assigneeCalendars === true ? 'on' : 'off']),
        position: { row: 4, order: 1 }
    })
    assigneeCalendars?: AssigneeCalendarsChoice;
}

/**
 * Gets the texts several views share, as a text of the form runs in its injection context.
 * @returns The common texts.
 */
function getCommonLabels(): ProjectsCommonLabels {
    return inject(PROJECTS_CONFIG).labels.common;
}

/**
 * Gets the texts of the calendar, as a text of the form runs in its injection context.
 * @returns The texts of the calendar.
 */
function getLabels(): ProjectCalendarLabels {
    return inject(PROJECTS_CONFIG).labels.calendar;
}

/**
 * Resolves the rules of a due date on a day off, named by the texts of the calendar.
 * @returns The options of the rule.
 */
function resolveRuleOptions(): StringOption[] {
    const labels: ProjectCalendarLabels = getLabels();
    return NON_WORKING_DAY_RULES.map(rule => ({ label: labels.rules[rule], value: rule }));
}

/**
 * Formats a calendar the due dates are written into, by the name of its connection.
 * @param target - The calendar, or null or undefined for none.
 * @param options - The calendars offered, whose labels name the connections.
 * @returns The text.
 */
function formatCalendarSync(target: ProjectCalendarSyncTargetModel | null | undefined, options: StringOption[]): string {
    const labels: ProjectCalendarLabels = getLabels();
    if (target == undefined) {
        return labels.noCalendarSync;
    }
    // a connection the user may not list, or one deleted meanwhile, shows by its id
    const connection: string = options.find(option => option.value === target.connectionId)?.label ?? target.connectionId;
    return labels.calendarSyncTarget(connection, target.calendarPath);
}