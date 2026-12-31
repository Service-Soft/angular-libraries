import { EntityUtilities, StringOption } from '@service-soft/ngx-entity/entity';
import { AssigneeCalendarsUtilities } from '@service-soft/ngx-projects/api';
import { ProjectCalendarModel, ProjectCalendarSyncModel, WorkingCalendarChangeModel, WorkingCalendarModel } from 'zibri-contract';

import { ProjectWorkingCalendar } from './project-working-calendar.entity';

/**
 * Turns the working calendar of the api into the one of the form and its changes back. Only used by the working
 * calendar.
 */
export abstract class ProjectWorkingCalendarUtilities {
    /**
     * The value of the calendar connection that writes the due dates into no calendar, which no id of a connection is.
     */
    static readonly NO_CALENDAR: string = 'none';

    /**
     * Resolves the calendar of the form: what the calendar of the api sets itself, and the weekdays from above while it
     * takes them from there.
     * @param model - The calendar as the api answers it.
     * @param calendarOptions - The calendars the due dates can be written into, none where they aren't chosen here.
     * @returns The calendar of the form.
     */
    static resolveCalendar(model: ProjectCalendarModel, calendarOptions: StringOption[]): ProjectWorkingCalendar {
        // an api before zibri 3.5 doesn't say what applies from above, which is what applies while nothing is set
        const inherited: WorkingCalendarModel = model.inherited ?? model.effective;
        const calendarSync: ProjectCalendarSyncModel | null | undefined = model.own.calendarSync;
        return {
            projectId: model.projectId ?? undefined,
            inherited,
            calendarOptions,
            inheritWeekdays: model.own.workingWeekdays == undefined,
            workingWeekdays: model.own.workingWeekdays ?? inherited.workingWeekdays,
            holidayCalendarId: model.own.holidayCalendarId ?? undefined,
            nonWorkingDay: model.own.nonWorkingDay ?? undefined,
            calendarConnectionId: calendarSync == undefined ? undefined : calendarSync.target?.connectionId ?? this.NO_CALENDAR,
            calendarPath: calendarSync?.target?.calendarPath,
            assigneeCalendars: AssigneeCalendarsUtilities.getChoice(model.own.assigneeCalendars)
        };
    }

    /* eslint-disable unicorn/no-null -- the api takes a value from above when it is null, and keeps it when it is absent */

    /**
     * Resolves the change of the calendar the user made in the form: each value they changed, or null to take it from
     * above, which is what an empty one does.
     * @param original - The calendar as it was loaded.
     * @param current - The calendar with the user's changes.
     * @returns The change, which leaves out what they didn't change.
     */
    static resolveChange(original: ProjectWorkingCalendar, current: Partial<ProjectWorkingCalendar>): WorkingCalendarChangeModel {
        const changed: Set<string> = new Set(Object.keys(EntityUtilities.resolveChanges(ProjectWorkingCalendar, original, current)));
        const values: ProjectWorkingCalendar = { ...original, ...current };
        const holidayCalendarId: string = values.holidayCalendarId?.trim() ?? '';
        return {
            ...changed.has('inheritWeekdays') || changed.has('workingWeekdays')
                ? { workingWeekdays: values.inheritWeekdays ? null : [...values.workingWeekdays].sort((a, b) => a - b) }
                : {},
            ...changed.has('holidayCalendarId') ? { holidayCalendarId: holidayCalendarId === '' ? null : holidayCalendarId } : {},
            ...changed.has('nonWorkingDay') ? { nonWorkingDay: values.nonWorkingDay ?? null } : {},
            ...changed.has('calendarConnectionId') || changed.has('calendarPath') ? { calendarSync: this.resolveCalendarSync(values) } : {},
            ...changed.has('assigneeCalendars') ? { assigneeCalendars: AssigneeCalendarsUtilities.getValue(values.assigneeCalendars) } : {}
        };
    }

    // null to take it from above, a target of null for none
    private static resolveCalendarSync(values: ProjectWorkingCalendar): ProjectCalendarSyncModel | null {
        const connectionId: string | undefined = values.calendarConnectionId;
        if (connectionId == undefined) {
            return null;
        }
        return {
            target: connectionId === this.NO_CALENDAR ? null : { connectionId, calendarPath: values.calendarPath?.trim() ?? '' }
        };
    }

    /* eslint-enable unicorn/no-null */
}