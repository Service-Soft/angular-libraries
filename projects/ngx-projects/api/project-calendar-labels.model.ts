import { NonWorkingDayRule } from 'zibri-contract';

/**
 * The texts of the working calendar of a project or the tenant, to translate them.
 */
export type ProjectCalendarLabels = {
    /**
     * The heading of the calendar of a project.
     */
    projectCalendar: string,
    /**
     * The heading of the calendar of the tenant, which its projects take what they leave unset from.
     */
    tenantCalendar: string,
    /**
     * The working weekdays.
     */
    workingWeekdays: string,
    /**
     * The holiday calendar whose holidays are no working days.
     */
    holidayCalendar: string,
    /**
     * The hint of the holiday calendar.
     */
    holidayCalendarHint: string,
    /**
     * What shows for no holiday calendar.
     */
    noHolidayCalendar: string,
    /**
     * What happens to a due date on a day that isn't a working day.
     */
    nonWorkingDay: string,
    /**
     * What each rule is called.
     */
    rules: Record<NonWorkingDayRule, string>,
    /**
     * The calendar the due dates of the tasks are written into.
     */
    calendarSync: string,
    /**
     * The connection of the tenant the calendar is reached through.
     */
    calendarConnection: string,
    /**
     * The path of the calendar on the server of its connection.
     */
    calendarPath: string,
    /**
     * The hint of the path of the calendar.
     */
    calendarPathHint: string,
    /**
     * What shows for no calendar.
     */
    noCalendarSync: string,
    /**
     * The hint in place of the calendar of the due dates while the tenant has no connection to a server of calendars.
     */
    noConnections: string,
    /**
     * A calendar as it shows, from the name of its connection and its path.
     */
    calendarSyncTarget: (connection: string, path: string) => string,
    /**
     * The checkbox of a value taken from the project above or the tenant.
     */
    inherit: string,
    /**
     * The value that applies, taken from above, from the value.
     */
    inherited: (value: string) => string,
    /**
     * What screen readers hear once the calendar was saved.
     */
    saved: string
};