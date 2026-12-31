import { CalendarConnectionPauseProblem } from './calendar-connection-pause-problem.type';

/**
 * The texts of the calendar connection of the current user, to translate them. Its server, url, username and password
 * are named by the texts of the connections.
 */
export type CalendarConnectionLabels = {
    /**
     * The heading of the view.
     */
    calendar: string,
    /**
     * What the calendar is for, below the heading.
     */
    description: string,
    /**
     * What the view says while the user has no connection.
     */
    noConnection: string,
    /**
     * What the view shows while it loads.
     */
    loading: string,
    /**
     * What the view says when the connection couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * The button that opens the form connecting a calendar, and its heading.
     */
    connect: string,
    /**
     * The path of the calendar on the server.
     */
    calendarPath: string,
    /**
     * The hint of the path of the calendar.
     */
    calendarPathHint: string,
    /**
     * The button that tests the connection.
     */
    test: string,
    /**
     * What shows while the api tests the connection, which may take a moment.
     */
    testing: string,
    /**
     * What the view says once the test passed.
     */
    tested: string,
    /**
     * The heading of what the test found, when it failed.
     */
    testFailed: string,
    /**
     * The button that opens the form changing the connection.
     */
    change: string,
    /**
     * The heading of the form changing the connection.
     */
    changeTitle: string,
    /**
     * What the view says once the connection was saved.
     */
    saved: string,
    /**
     * The button that removes the connection.
     */
    remove: string,
    /**
     * The question before the connection is removed.
     */
    removeQuestion: string,
    /**
     * What removing the connection does.
     */
    removeWarning: string,
    /**
     * The button that closes the question without removing it.
     */
    cancel: string,
    /**
     * What the view says once the connection was removed.
     */
    removed: string,
    /**
     * What the view says while the connection is paused, from when it was paused.
     */
    paused: (since: string) => string,
    /**
     * Why the connection was paused, by the code of the problem.
     */
    pauseProblems: Record<CalendarConnectionPauseProblem, string>,
    /**
     * Why the connection was paused, for any other problem.
     */
    otherPauseProblem: string,
    /**
     * How the user resumes a paused connection.
     */
    resumeHint: string
};