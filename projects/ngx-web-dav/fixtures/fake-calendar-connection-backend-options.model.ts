import { UserCalendarConnectionModel } from 'zibri-contract';

/**
 * How a FakeCalendarConnectionBackend answers.
 */
export type FakeCalendarConnectionBackendOptions = {
    /**
     * The url it has the routes at, CALENDAR_CONNECTION_URL by default.
     */
    baseUrl?: string,
    /**
     * The connection the user starts with, none by default. It logs in with WEB_DAV_PASSWORD.
     */
    connection?: UserCalendarConnectionModel,
    /**
     * The only password the server accepts, like WEB_DAV_PASSWORD. A test with any other is refused with 400, like by a
     * server that refused the login. Every password is accepted by default.
     */
    password?: string,
    /**
     * The calendars the server has, by their paths. A test of any other is refused with 400, like of a calendar that is
     * missing. CALENDAR_PATH by default.
     */
    calendarPaths?: string[],
    /**
     * Whether it answers every request with 503, like an api that is down.
     */
    unavailable?: boolean
};