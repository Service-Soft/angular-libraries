/**
 * Why the calendar connection of a user was paused, as the code of the problem its test found, for the problems a
 * connection that worked runs into: a login the server refuses, a calendar the user may not read, a calendar that is
 * gone, and a server or host that can't be reached.
 */
export type CalendarConnectionPauseProblem = 'credentials' | 'forbidden' | 'folder' | 'unreachable' | 'unknownHost';