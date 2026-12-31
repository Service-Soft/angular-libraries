import { inject, InjectionToken, Provider } from '@angular/core';

import { ProjectsConfigChanges } from './projects-config-changes.model';
import { ProjectsConfig } from './projects-config.model';
import { ProjectsLabelsChanges } from './projects-labels-changes.model';
import { ProjectsLabels } from './projects-labels.model';
import { ProjectsService } from './projects.service';

/**
 * The texts of the views when nothing changes them, as $localize, which an app translates like its own.
 * @returns The default labels.
 */
function getDefaultProjectsLabels(): ProjectsLabels {
    return {
        common: {
            loading: $localize`:@@ngx-projects.api.common.loading:Loading`,
            loadingFailed: $localize`:@@ngx-projects.api.common.loadingFailed:The projects couldn't be loaded.`,
            unknownUser: $localize`:@@ngx-projects.api.common.unknownUser:Unknown user`,
            archived: $localize`:@@ngx-projects.api.common.archived:Archived`,
            roles: {
                viewer: $localize`:@@ngx-projects.api.common.roles.viewer:Viewer`,
                commenter: $localize`:@@ngx-projects.api.common.roles.commenter:Commenter`,
                editor: $localize`:@@ngx-projects.api.common.roles.editor:Editor`
            },
            save: $localize`:@@ngx-projects.api.common.save:Save`,
            cancel: $localize`:@@ngx-projects.api.common.cancel:Cancel`,
            edit: $localize`:@@ngx-projects.api.common.edit:Edit`,
            delete: $localize`:@@ngx-projects.api.common.delete:Delete`,
            actionsOf: name => $localize`:@@ngx-projects.api.common.actionsOf:Actions of ${name}:name:`,
            assigneeCalendars: $localize`:@@ngx-projects.api.common.assigneeCalendars:Into the calendars of the assignees`,
            assigneeCalendarsHint: $localize`:@@ngx-projects.api.common.assigneeCalendarsHint:Writes each due date into the calendar every assignee connected`,
            assigneeCalendarsChoices: {
                on: $localize`:@@ngx-projects.api.common.assigneeCalendarsChoices.on:On`,
                off: $localize`:@@ngx-projects.api.common.assigneeCalendarsChoices.off:Off`
            },
            projectAssigneeCalendars: $localize`:@@ngx-projects.api.common.projectAssigneeCalendars:As the calendar of the project says`
        },
        projects: {
            projects: $localize`:@@ngx-projects.api.projects.projects:Projects`,
            search: $localize`:@@ngx-projects.api.projects.search:Search by name`,
            activeProjects: $localize`:@@ngx-projects.api.projects.activeProjects:Active`,
            archivedProjects: $localize`:@@ngx-projects.api.projects.archivedProjects:Archived`,
            noProjects: $localize`:@@ngx-projects.api.projects.noProjects:There is no project yet.`,
            noMatches: $localize`:@@ngx-projects.api.projects.noMatches:No project matches the search.`,
            noArchivedProjects: $localize`:@@ngx-projects.api.projects.noArchivedProjects:No project is archived.`,
            subProjects: $localize`:@@ngx-projects.api.projects.subProjects:Sub-projects`,
            noSubProjects: $localize`:@@ngx-projects.api.projects.noSubProjects:There is no sub-project yet.`,
            openTasks: count => $localize`:@@ngx-projects.api.projects.openTasks:${count}:count: open`,
            overdueTasks: count => $localize`:@@ngx-projects.api.projects.overdueTasks:${count}:count: overdue`,
            nextDue: day => $localize`:@@ngx-projects.api.projects.nextDue:Next due ${day}:day:`,
            nothingDue: $localize`:@@ngx-projects.api.projects.nothingDue:Nothing due`,
            sharedWith: count => $localize`:@@ngx-projects.api.projects.sharedWith:Shared with ${count}:count:`,
            createBelow: name => $localize`:@@ngx-projects.api.projects.createBelow:New project in ${name}:name:`,
            create: $localize`:@@ngx-projects.api.projects.create:Create a project`,
            name: $localize`:@@ngx-projects.api.projects.name:Name`,
            parent: $localize`:@@ngx-projects.api.projects.parent:Below`,
            noParent: $localize`:@@ngx-projects.api.projects.noParent:At the top`,
            addBelow: $localize`:@@ngx-projects.api.projects.addBelow:Add a project below`,
            archive: $localize`:@@ngx-projects.api.projects.archive:Archive`,
            unarchive: $localize`:@@ngx-projects.api.projects.unarchive:Bring back`,
            created: name => $localize`:@@ngx-projects.api.projects.created:The project ${name}:name: was created.`,
            archivedProject: name => $localize`:@@ngx-projects.api.projects.archivedProject:${name}:name: was archived.`,
            unarchivedProject: name => $localize`:@@ngx-projects.api.projects.unarchivedProject:${name}:name: was brought back.`
        },
        board: {
            board: project => $localize`:@@ngx-projects.api.board.board:Board of ${project}:project:`,
            archivedHint: $localize`:@@ngx-projects.api.board.archivedHint:The project is archived, so nothing of it can be changed.`,
            deleted: $localize`:@@ngx-projects.api.board.deleted:The project was deleted.`,
            noColumns: $localize`:@@ngx-projects.api.board.noColumns:The board has no column yet.`,
            addColumn: $localize`:@@ngx-projects.api.board.addColumn:Add a column`,
            columnName: $localize`:@@ngx-projects.api.board.columnName:Name of the column`,
            columnIsDone: $localize`:@@ngx-projects.api.board.columnIsDone:Its tasks are done`,
            done: $localize`:@@ngx-projects.api.board.done:Done`,
            renameColumn: $localize`:@@ngx-projects.api.board.renameColumn:Rename the column`,
            markDone: $localize`:@@ngx-projects.api.board.markDone:Mark its tasks as done`,
            markNotDone: $localize`:@@ngx-projects.api.board.markNotDone:Mark its tasks as not done`,
            moveColumnBack: $localize`:@@ngx-projects.api.board.moveColumnBack:Move back`,
            moveColumnForward: $localize`:@@ngx-projects.api.board.moveColumnForward:Move forward`,
            deleteColumn: $localize`:@@ngx-projects.api.board.deleteColumn:Delete the column`,
            addTask: $localize`:@@ngx-projects.api.board.addTask:Add a task`,
            taskTitle: $localize`:@@ngx-projects.api.board.taskTitle:Title of the task`,
            due: date => $localize`:@@ngx-projects.api.board.due:Due ${date}:date:`,
            overdue: $localize`:@@ngx-projects.api.board.overdue:Overdue`,
            assignedTo: names => $localize`:@@ngx-projects.api.board.assignedTo:Assigned to ${names}:names:`,
            partOf: title => $localize`:@@ngx-projects.api.board.partOf:Part of ${title}:title:`,
            taskAdded: title => $localize`:@@ngx-projects.api.board.taskAdded:${title}:title: was added.`,
            columnAdded: name => $localize`:@@ngx-projects.api.board.columnAdded:The column ${name}:name: was added.`,
            moveFailed: $localize`:@@ngx-projects.api.board.moveFailed:The task couldn't be moved. The board shows it where it is.`,
            taskDialog: $localize`:@@ngx-projects.api.board.taskDialog:Task`
        },
        task: {
            title: $localize`:@@ngx-projects.api.task.title:Title`,
            description: $localize`:@@ngx-projects.api.task.description:Description`,
            markdownHint: $localize`:@@ngx-projects.api.task.markdownHint:Markdown, like **bold**, a - list or a [link](https://example.com)`,
            noDescription: $localize`:@@ngx-projects.api.task.noDescription:No description`,
            dueOn: $localize`:@@ngx-projects.api.task.dueOn:Due date`,
            noDueDate: $localize`:@@ngx-projects.api.task.noDueDate:None`,
            assignees: $localize`:@@ngx-projects.api.task.assignees:Assigned to`,
            nobody: $localize`:@@ngx-projects.api.task.nobody:Nobody`,
            labels: $localize`:@@ngx-projects.api.task.labels:Labels`,
            noLabels: $localize`:@@ngx-projects.api.task.noLabels:None`,
            column: $localize`:@@ngx-projects.api.task.column:Column`,
            parent: $localize`:@@ngx-projects.api.task.parent:Part of`,
            noParent: $localize`:@@ngx-projects.api.task.noParent:No other task`,
            subtasks: $localize`:@@ngx-projects.api.task.subtasks:Sub-tasks`,
            noSubtasks: $localize`:@@ngx-projects.api.task.noSubtasks:No task is a part of this one yet.`,
            addSubtask: $localize`:@@ngx-projects.api.task.addSubtask:Add a sub-task`,
            comments: $localize`:@@ngx-projects.api.task.comments:Comments`,
            noComments: $localize`:@@ngx-projects.api.task.noComments:No comment yet.`,
            comment: $localize`:@@ngx-projects.api.task.comment:Comment`,
            commentedBy: (name, date) => $localize`:@@ngx-projects.api.task.commentedBy:${name}:name: on ${date}:date:`,
            edited: $localize`:@@ngx-projects.api.task.edited:(edited)`,
            moreComments: $localize`:@@ngx-projects.api.task.moreComments:Show more comments`,
            history: $localize`:@@ngx-projects.api.task.history:History`,
            system: $localize`:@@ngx-projects.api.task.system:System`,
            deleteTask: $localize`:@@ngx-projects.api.task.deleteTask:Delete the task`,
            deleteTaskQuestion: $localize`:@@ngx-projects.api.task.deleteTaskQuestion:Delete this task?`,
            deleteTaskWarning: $localize`:@@ngx-projects.api.task.deleteTaskWarning:Its comments are deleted with it, and its sub-tasks are a part of no task anymore. This can't be undone.`,
            deleteCommentQuestion: $localize`:@@ngx-projects.api.task.deleteCommentQuestion:Delete this comment?`,
            taskDeleted: $localize`:@@ngx-projects.api.task.taskDeleted:The task was deleted.`,
            saved: $localize`:@@ngx-projects.api.task.saved:The task was saved.`,
            commented: $localize`:@@ngx-projects.api.task.commented:Your comment was added.`,
            details: $localize`:@@ngx-projects.api.task.details:Details`,
            commentsTab: count => $localize`:@@ngx-projects.api.task.commentsTab:Comments (${count}:count:)`,
            close: $localize`:@@ngx-projects.api.task.close:Close`,
            discardQuestion: $localize`:@@ngx-projects.api.task.discardQuestion:Discard your changes?`,
            discardWarning: $localize`:@@ngx-projects.api.task.discardWarning:The changes of the task you didn't save are lost.`,
            discard: $localize`:@@ngx-projects.api.task.discard:Discard`
        },
        sharing: {
            shares: $localize`:@@ngx-projects.api.sharing.shares:Shared with`,
            noShares: $localize`:@@ngx-projects.api.sharing.noShares:The project is shared with nobody yet.`,
            inheritedHint: $localize`:@@ngx-projects.api.sharing.inheritedHint:People a project above this one is shared with see this one as well.`,
            role: $localize`:@@ngx-projects.api.sharing.role:Role`,
            roleOf: name => $localize`:@@ngx-projects.api.sharing.roleOf:Role of ${name}:name:`,
            unshare: name => $localize`:@@ngx-projects.api.sharing.unshare:End the share with ${name}:name:`,
            unshareQuestion: name => $localize`:@@ngx-projects.api.sharing.unshareQuestion:End the share with ${name}:name:?`,
            unshareWarning: $localize`:@@ngx-projects.api.sharing.unshareWarning:They see nothing of the project from their next request on, unless a project above it is shared with them.`,
            unshareConfirm: $localize`:@@ngx-projects.api.sharing.unshareConfirm:End the share`,
            changeRoleQuestion: (name, role) => $localize`:@@ngx-projects.api.sharing.changeRoleQuestion:Make ${name}:name: ${role}:role:?`,
            changeRoleWarning: $localize`:@@ngx-projects.api.sharing.changeRoleWarning:They may do what the new role allows from their next request on, and no more. When the share is your own, you may not be able to change it back.`,
            changeRoleConfirm: $localize`:@@ngx-projects.api.sharing.changeRoleConfirm:Change the role`,
            shareByEmail: $localize`:@@ngx-projects.api.sharing.shareByEmail:Share by email`,
            email: $localize`:@@ngx-projects.api.sharing.email:Email`,
            name: $localize`:@@ngx-projects.api.sharing.name:Name`,
            nameHint: $localize`:@@ngx-projects.api.sharing.nameHint:How the invitation addresses them`,
            withoutPassword: $localize`:@@ngx-projects.api.sharing.withoutPassword:Logs in with a link sent by email, without a password`,
            shareWithMember: $localize`:@@ngx-projects.api.sharing.shareWithMember:Share with a member`,
            member: $localize`:@@ngx-projects.api.sharing.member:Member`,
            shared: name => $localize`:@@ngx-projects.api.sharing.shared:The project is shared with ${name}:name:.`,
            invited: email => $localize`:@@ngx-projects.api.sharing.invited:An invitation was sent to ${email}:email:. The project is shared once it is accepted.`,
            roleChanged: (name, role) => $localize`:@@ngx-projects.api.sharing.roleChanged:The role of ${name}:name: is ${role}:role: now.`,
            unshared: name => $localize`:@@ngx-projects.api.sharing.unshared:The share with ${name}:name: ended.`
        },
        recurringTasks: {
            recurringTasks: $localize`:@@ngx-projects.api.recurringTasks.recurringTasks:Recurring tasks`,
            noRecurringTasks: $localize`:@@ngx-projects.api.recurringTasks.noRecurringTasks:There is no recurring task yet.`,
            create: $localize`:@@ngx-projects.api.recurringTasks.create:Add a recurring task`,
            change: $localize`:@@ngx-projects.api.recurringTasks.change:Change the recurring task`,
            title: $localize`:@@ngx-projects.api.recurringTasks.title:Title`,
            description: $localize`:@@ngx-projects.api.recurringTasks.description:Description`,
            every: $localize`:@@ngx-projects.api.recurringTasks.every:Every`,
            unit: $localize`:@@ngx-projects.api.recurringTasks.unit:Unit`,
            units: {
                day: $localize`:@@ngx-projects.api.recurringTasks.units.day:Days`,
                week: $localize`:@@ngx-projects.api.recurringTasks.units.week:Weeks`,
                month: $localize`:@@ngx-projects.api.recurringTasks.units.month:Months`,
                year: $localize`:@@ngx-projects.api.recurringTasks.units.year:Years`
            },
            weekdays: $localize`:@@ngx-projects.api.recurringTasks.weekdays:On`,
            dayOfMonth: $localize`:@@ngx-projects.api.recurringTasks.dayOfMonth:Day of the month`,
            dayOfMonthHint: $localize`:@@ngx-projects.api.recurringTasks.dayOfMonthHint:A month without it takes its last day`,
            lastDayOfMonth: $localize`:@@ngx-projects.api.recurringTasks.lastDayOfMonth:On the last day of the month`,
            month: $localize`:@@ngx-projects.api.recurringTasks.month:Month`,
            startsOn: $localize`:@@ngx-projects.api.recurringTasks.startsOn:First day`,
            until: $localize`:@@ngx-projects.api.recurringTasks.until:Last day`,
            count: $localize`:@@ngx-projects.api.recurringTasks.count:At most this many times`,
            timezone: $localize`:@@ngx-projects.api.recurringTasks.timezone:Time zone`,
            leadTime: $localize`:@@ngx-projects.api.recurringTasks.leadTime:Days it is created ahead`,
            nonWorkingDay: $localize`:@@ngx-projects.api.recurringTasks.nonWorkingDay:Due on a day off`,
            projectRule: $localize`:@@ngx-projects.api.recurringTasks.projectRule:As the calendar of the project says`,
            rules: {
                keep: $localize`:@@ngx-projects.api.recurringTasks.rules.keep:Stays on that day`,
                previous: $localize`:@@ngx-projects.api.recurringTasks.rules.previous:Moves to the working day before`,
                next: $localize`:@@ngx-projects.api.recurringTasks.rules.next:Moves to the working day after`
            },
            recurrence: $localize`:@@ngx-projects.api.recurringTasks.recurrence:Recurrence`,
            activePeriod: $localize`:@@ngx-projects.api.recurringTasks.activePeriod:Period`,
            status: $localize`:@@ngx-projects.api.recurringTasks.status:Status`,
            paused: $localize`:@@ngx-projects.api.recurringTasks.paused:Paused`,
            pause: $localize`:@@ngx-projects.api.recurringTasks.pause:Pause`,
            resume: $localize`:@@ngx-projects.api.recurringTasks.resume:Resume`,
            deleteQuestion: $localize`:@@ngx-projects.api.recurringTasks.deleteQuestion:Delete this recurring task?`,
            deleteWarning: $localize`:@@ngx-projects.api.recurringTasks.deleteWarning:No task is created for it anymore. The tasks created for it stay.`,
            everyUnit: {
                day: $localize`:@@ngx-projects.api.recurringTasks.everyUnit.day:Every day`,
                week: $localize`:@@ngx-projects.api.recurringTasks.everyUnit.week:Every week`,
                month: $localize`:@@ngx-projects.api.recurringTasks.everyUnit.month:Every month`,
                year: $localize`:@@ngx-projects.api.recurringTasks.everyUnit.year:Every year`
            },
            everyUnits: {
                day: every => $localize`:@@ngx-projects.api.recurringTasks.everyUnits.day:Every ${every}:every: days`,
                week: every => $localize`:@@ngx-projects.api.recurringTasks.everyUnits.week:Every ${every}:every: weeks`,
                month: every => $localize`:@@ngx-projects.api.recurringTasks.everyUnits.month:Every ${every}:every: months`,
                year: every => $localize`:@@ngx-projects.api.recurringTasks.everyUnits.year:Every ${every}:every: years`
            },
            onWeekdays: weekdays => $localize`:@@ngx-projects.api.recurringTasks.onWeekdays:on ${weekdays}:weekdays:`,
            onDayOfMonth: day => $localize`:@@ngx-projects.api.recurringTasks.onDayOfMonth:on day ${day}:day:`,
            onLastDayOfMonth: $localize`:@@ngx-projects.api.recurringTasks.onLastDayOfMonth:on the last day`,
            inMonth: month => $localize`:@@ngx-projects.api.recurringTasks.inMonth:in ${month}:month:`,
            period: (from, until) => until == undefined
                ? $localize`:@@ngx-projects.api.recurringTasks.periodFrom:From ${from}:from:`
                : $localize`:@@ngx-projects.api.recurringTasks.period:From ${from}:from: until ${until}:until:`,
            createdAhead: days => $localize`:@@ngx-projects.api.recurringTasks.createdAhead:Created ${days}:days: days ahead`,
            saved: title => $localize`:@@ngx-projects.api.recurringTasks.saved:${title}:title: was saved.`
        },
        calendar: {
            projectCalendar: $localize`:@@ngx-projects.api.calendar.projectCalendar:Working calendar`,
            tenantCalendar: $localize`:@@ngx-projects.api.calendar.tenantCalendar:Working calendar of all projects`,
            workingWeekdays: $localize`:@@ngx-projects.api.calendar.workingWeekdays:Working days`,
            holidayCalendar: $localize`:@@ngx-projects.api.calendar.holidayCalendar:Holiday calendar`,
            holidayCalendarHint: $localize`:@@ngx-projects.api.calendar.holidayCalendarHint:The holidays your app knows by this name are days off, like de-by`,
            noHolidayCalendar: $localize`:@@ngx-projects.api.calendar.noHolidayCalendar:None`,
            nonWorkingDay: $localize`:@@ngx-projects.api.calendar.nonWorkingDay:A due date on a day off`,
            rules: {
                keep: $localize`:@@ngx-projects.api.calendar.rules.keep:Stays on that day`,
                previous: $localize`:@@ngx-projects.api.calendar.rules.previous:Moves to the working day before`,
                next: $localize`:@@ngx-projects.api.calendar.rules.next:Moves to the working day after`
            },
            calendarSync: $localize`:@@ngx-projects.api.calendar.calendarSync:Calendar of the due dates`,
            calendarPath: $localize`:@@ngx-projects.api.calendar.calendarPath:Path of the calendar`,
            calendarPathHint: $localize`:@@ngx-projects.api.calendar.calendarPathHint:Where the calendar is on the server of the connection, like calendars/ada/projects`,
            noCalendarSync: $localize`:@@ngx-projects.api.calendar.noCalendarSync:None`,
            noConnections: $localize`:@@ngx-projects.api.calendar.noConnections:The due dates are written into a calendar once a connection to a server of calendars, like a Nextcloud, is added.`,
            calendarSyncTarget: (connection, path) => $localize`:@@ngx-projects.api.calendar.calendarSyncTarget:${path}:path: on ${connection}:connection:`,
            inherit: $localize`:@@ngx-projects.api.calendar.inherit:As above`,
            inherited: value => $localize`:@@ngx-projects.api.calendar.inherited:Above: ${value}:value:`,
            saved: $localize`:@@ngx-projects.api.calendar.saved:The working calendar was saved.`
        },
        tasks: {
            tasks: $localize`:@@ngx-projects.api.tasks.tasks:Tasks`,
            title: $localize`:@@ngx-projects.api.tasks.title:Title`,
            project: $localize`:@@ngx-projects.api.tasks.project:Project`,
            due: $localize`:@@ngx-projects.api.tasks.due:Due`,
            overdue: $localize`:@@ngx-projects.api.tasks.overdue:Overdue`,
            status: $localize`:@@ngx-projects.api.tasks.status:Status`,
            open: $localize`:@@ngx-projects.api.tasks.open:Open`,
            done: $localize`:@@ngx-projects.api.tasks.done:Done`,
            noOpenTasks: $localize`:@@ngx-projects.api.tasks.noOpenTasks:There is no open task.`,
            noTasks: $localize`:@@ngx-projects.api.tasks.noTasks:There is no task.`,
            noMatches: $localize`:@@ngx-projects.api.tasks.noMatches:No task matches the search.`
        }
    };
}

/**
 * The values of the projects when nothing changes them. Their texts are $localize, which an app translates like its
 * own, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultProjectsConfig(): ProjectsConfig {
    return {
        baseUrl: undefined,
        paths: {
            board: 'board',
            users: 'users',
            columns: 'columns',
            tasks: 'tasks',
            labels: 'labels',
            comments: 'comments',
            shares: 'shares',
            archive: 'archive',
            move: 'move',
            recurringTasks: 'recurring-tasks',
            calendar: 'calendar'
        },
        liveUpdates: true,
        websocketEventPrefix: 'projects:',
        projectPath: '/projects',
        taskPath: 'tasks',
        canWrite: false,
        canManage: false,
        assigneeCalendars: false,
        commentPageSize: 20,
        tasksPageSize: 20,
        // the parts of the date inputs of ui, so a day reads the same in a list as in an input.
        dateFormat: { year: 'numeric', month: '2-digit', day: '2-digit' },
        dateTimeFormat: { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
        headingLevel: 2,
        labels: getDefaultProjectsLabels()
    };
}

/**
 * Merges the labels to change into the ones of the parent, view by view.
 * @param parent - The labels of the parent injector.
 * @param changes - The labels to change.
 * @returns The merged labels.
 */
function mergeLabels(parent: ProjectsLabels, changes: ProjectsLabelsChanges | undefined): ProjectsLabels {
    return {
        common: { ...parent.common, ...changes?.common },
        projects: { ...parent.projects, ...changes?.projects },
        board: { ...parent.board, ...changes?.board },
        task: { ...parent.task, ...changes?.task },
        sharing: { ...parent.sharing, ...changes?.sharing },
        recurringTasks: { ...parent.recurringTasks, ...changes?.recurringTasks },
        calendar: { ...parent.calendar, ...changes?.calendar },
        tasks: { ...parent.tasks, ...changes?.tasks }
    };
}

/**
 * Where the projects are, and the values their views use, below this injector. Change them with provideProjectsConfig.
 */
export const PROJECTS_CONFIG: InjectionToken<ProjectsConfig> = new InjectionToken<ProjectsConfig>(
    'PROJECTS_CONFIG',
    { providedIn: 'root', factory: () => getDefaultProjectsConfig() }
);

/**
 * Sets where the projects are, `{ baseUrl }`, and changes the values their views use, like whether the user may write
 * projects or the labels to translate them. Provide it in the application config for the whole app, or in a component or route for
 * only that part of it. Values you leave out are taken from the parent injector, including single paths and labels. It
 * provides the ProjectsService there as well, which reads it.
 * @param config - The values to change.
 * @returns The providers of PROJECTS_CONFIG and of the ProjectsService.
 */
export function provideProjectsConfig(config: ProjectsConfigChanges): Provider[] {
    return [
        {
            provide: PROJECTS_CONFIG,
            useFactory: (): ProjectsConfig => {
                const parent: ProjectsConfig = inject(PROJECTS_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultProjectsConfig();
                return {
                    ...parent,
                    ...config,
                    baseUrl: config.baseUrl ?? parent.baseUrl,
                    paths: { ...parent.paths, ...config.paths },
                    labels: mergeLabels(parent.labels, config.labels)
                };
            }
        },
        // the ProjectsService of the root would only know the config of the root.
        ProjectsService
    ];
}