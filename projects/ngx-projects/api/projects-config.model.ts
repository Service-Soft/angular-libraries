import { HeadingLevel } from '@service-soft/ui/heading';

import { ProjectsLabels } from './projects-labels.model';
import { ProjectsPaths } from './projects-paths.model';

/**
 * Where the projects are, and the values their views use.
 */
export type ProjectsConfig = {
    /**
     * The url of the projects routes of your api, like 'https://api.example.com/projects'. Undefined until
     * provideProjectsConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The paths of the routes below the baseUrl.
     */
    paths: ProjectsPaths,
    /**
     * Whether the board and the task follow the changes of others live, through the WebsocketService of
     * ngx-websocket, which then needs provideWebsocketConfig. True by default.
     */
    liveUpdates: boolean,
    /**
     * What the events of the board subscriptions of your websocket start with, the `eventPrefix` of the websocket
     * controller of your api. 'projects:' by default.
     */
    websocketEventPrefix: string,
    /**
     * The route of the board of a project, which a project links to with its id after it, like '/projects'.
     */
    projectPath: string,
    /**
     * The path below the board of a project that opens a task in a dialog over it, with the id of the task after it:
     * `<projectPath>/<projectId>/<taskPath>/<taskId>`, which `PROJECT_BOARD_ROUTE` matches. 'tasks' by default.
     */
    taskPath: string,
    /**
     * Whether the user may create and change projects, like with `projects.write`, which the tree shows its form by
     * while its `canWrite` isn't set. False by default.
     */
    canWrite: boolean,
    /**
     * Whether the user may archive and share projects and change working calendars, like with `projects.manage`. False
     * by default.
     */
    canManage: boolean,
    /**
     * Whether your api writes the due dates of tasks into the calendars their assignees connected, which the working
     * calendars, the tasks and the recurring tasks then turn on and off. Turn it on where your api does, like zibri with
     * `assigneeCalendars` of the calendar sync of its projects plugin. False by default.
     */
    assigneeCalendars: boolean,
    /**
     * How many comments a task loads at once.
     */
    commentPageSize: number,
    /**
     * How many tasks a page of `<ngx-project-tasks>` has, while its `pageSize` isn't set.
     */
    tasksPageSize: number,
    /**
     * How days show, like the due date of a task, as the options of Intl.DateTimeFormat in the LOCALE_ID of the app.
     * By default like the date inputs of ui write them: '12/31/2026' in 'en-US' or '31.12.2026' in 'de'.
     */
    dateFormat: Intl.DateTimeFormatOptions,
    /**
     * How moments show, like when a comment was written.
     */
    dateTimeFormat: Intl.DateTimeFormatOptions,
    /**
     * The level of the headings of the views. Their sections are headed one level below.
     */
    headingLevel: HeadingLevel,
    /**
     * The texts of the views.
     */
    labels: ProjectsLabels
};