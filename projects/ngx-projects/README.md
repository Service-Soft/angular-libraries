# ngx-projects
The views of the projects of your api: the nested projects as cards, with what is open on each, the board of a project with its columns and tasks, the details of a task with its description, sub-tasks, comments and history, sharing a project with selected people like its customer, its recurring tasks, and the working calendars that keep their due dates to working days. The board and the task follow the changes of others live. Each view shows only what the role of the user allows.

It reads and writes the projects through the models of [zibri-contract](https://www.npmjs.com/package/zibri-contract), like `ProjectModel`, `ProjectBoardModel` and `TaskModel`, which any api can answer; the projects plugin of [zibri](https://www.npmjs.com/package/zibri) is one that does. It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), whose board and markdown it shows the tasks with, follows the live changes with [@service-soft/ngx-websocket](https://www.npmjs.com/package/@service-soft/ngx-websocket), shows the history of a task with [@service-soft/ngx-change-sets](https://www.npmjs.com/package/@service-soft/ngx-change-sets), loads the connections of the calendars the due dates are written into with [@service-soft/ngx-web-dav](https://www.npmjs.com/package/@service-soft/ngx-web-dav), and is styled with Tailwind CSS.

# Table of Contents
- [ngx-projects](#ngx-projects)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [The role of the user](#the-role-of-the-user)
- [The projects](#the-projects)
- [The board](#the-board)
- [The task](#the-task)
- [The tasks](#the-tasks)
- [Sharing](#sharing)
- [Recurring tasks](#recurring-tasks)
- [The working calendar](#the-working-calendar)
- [The routes of the api](#the-routes-of-the-api)
- [Configuration](#configuration)
  - [Translating](#translating)
- [License](#license)

# Requirements
Angular 22 with the router and `@angular/localize`, which [translates the texts](#translating), and Tailwind CSS 4. The board moves its cards with `@angular/cdk`, the inputs of ui need `@angular/aria`, and markdown is rendered with [marked](https://www.npmjs.com/package/marked):

```sh
npm install @service-soft/ngx-projects @service-soft/ngx-websocket @service-soft/ngx-change-sets @service-soft/ngx-error-handling @service-soft/ngx-web-dav @service-soft/ui @angular/aria @angular/cdk marked socket.io-client zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-change-sets";
@import "@service-soft/ngx-projects";
```

Give it the url of the projects routes of your api, and `HttpClient`, which it sends the requests with. The live changes come over the websocket of ngx-websocket, see [its setup](https://www.npmjs.com/package/@service-soft/ngx-websocket#setup); without one, set `liveUpdates: false`. The views take their ids from the route, which `withComponentInputBinding()` hands them:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideProjectsConfig } from '@service-soft/ngx-projects/api';
import { provideWebsocketConfig } from '@service-soft/ngx-websocket/websocket';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideRouter(routes, withComponentInputBinding()),
        provideWebsocketConfig({ url: 'https://api.example.com' }),
        provideProjectsConfig({ baseUrl: 'https://api.example.com/projects' })
    ]
};
```

```ts
// app.routes.ts
export const routes: Routes = [
    { path: 'projects', loadComponent: async () => (await import('@service-soft/ngx-projects/projects')).ProjectsComponent },
    // the board and a task open over it, `tasks/:taskId`, as one route, so the board stays while a task opens and closes
    // (import { PROJECT_BOARD_ROUTE } from '@service-soft/ngx-projects/api')
    {
        path: 'projects/:projectId',
        children: [{
            ...PROJECT_BOARD_ROUTE,
            loadComponent: async () => (await import('@service-soft/ngx-projects/board')).ProjectBoardComponent,
            // the id of the signed in user, whose own comments they change in the task, from your app, like its auth service
            resolve: { userId: () => inject(AuthService).userId }
        }]
    }
];
```

The router hands the views the parameters of the route, its `data` and what its `resolve` resolves, by the names of their inputs, and sets every other input to undefined. So an input that isn't in the url, like `userId` of the board, which tells the user's own comments apart, comes from `resolve` (or `data`); without it, no comment is the user's own.

Each view is an entry point of its own, so each page loads only its own code. All of them read the `ProjectsService` and the config of `@service-soft/ngx-projects/api`. A project links to its board at `projectPath` of the config with its id after it, `/projects/<id>`, and a task to `/projects/<projectId>/<taskPath>/<taskId>`, `/projects/<projectId>/tasks/<taskId>`, which opens it in a dialog over the board. `PROJECT_BOARD_ROUTE` of `@service-soft/ngx-projects/api`, spread into the route of the board, matches the board with and without a task by `taskPath` of the config, and the router hands the board `taskId` with `withComponentInputBinding()`.

# The role of the user
The api decides on every request what the user may do, and answers a `403` otherwise; the views only leave out what the user can't do. A change the api refuses goes to the `ErrorHandler` of your app, like the dialog of [@service-soft/ngx-error-handling](https://www.npmjs.com/package/@service-soft/ngx-error-handling); one that asks first, like deleting a task or ending a share, is sent from its question, which stays open then. The role of the user on a project comes from the api: the board and the task read it from the `access` of the board, `GET /:projectId/board`, and the recurring tasks from the one of the project, `GET /:projectId`. A viewer reads, a commenter also comments, an editor also moves and writes the tasks and columns. A member with `projects.read` is a viewer of every project, and with `projects.write` beside it an editor; a guest holds the role of the share of the project or of a project above it, and `fullAccess` of the `access` tells the two apart. An archived project is read only, whatever the role.

Whether the user creates, archives and manages projects isn't a role on one project, so your app passes it, like from the permissions of the user:

| Input | Of | Values | What it shows |
|---|---|---|---|
| `canWrite` | the projects | `boolean` | The button and dialog that create projects, like with `projects.write`. `canWrite` of the config by default, `false` |
| `canManage` | the projects, the calendar | `boolean` | Archiving projects and changing working calendars, like with `projects.manage`. `canManage` of the config by default, `false` |

A member with `projects.write` creates projects: `provideProjectsConfig({ canWrite: true })`.

# The projects
```html
<ngx-projects [canWrite]="mayWrite" [canManage]="mayManage" />
```

Every project the user sees, as cards. The projects at the top without any below them come first, then a section for each other one at the top, headed by its name, with a card for each project directly below it. A card links to the board of its project and shows its description as plain text, cut off after two lines, how many tasks of it and the projects below it are open, how many of them are overdue and when the next one is due, who the project is shared with, and the projects directly below it as rows with their open tasks. The api lists these with each project, `ProjectWithSummaryModel` of zibri 3.5; the due days are compared with the day of the browser, so overdue means overdue where the user is. A guest sees the project shared with them at the top, as they don't see the ones above it, and isn't told who else it is shared with. The search keeps the cards whose project, or a project below it, has a name containing it, and every card of a section whose project has; the archived projects are a tab of their own.

Deeper projects show on a page of the project above them: `<ngx-projects [parentId]="projectId" />`, like a tab beside its board, is the page of the projects directly below it, as cards headed by "Sub-projects", or says that it has none. With `canWrite` a button next to the heading creates one below it, except below an archived project, which shows its archived ones.

With `canWrite` a button next to the heading opens the dialog of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) that creates a project, at the top or below another, which the last card of a section and the menu of a project open as well. It is the `Project` entity, which the `ProjectService` creates, so an app opens the same dialog with `inject(EntityDialogService).create(inject(ProjectService), { values: { parentId } })`; its select of the parent offers the projects that aren't archived, by their path. A refusal of the api goes to the `ErrorHandler` of the app, and the dialog stays open with what the user entered; with `canManage` the menu archives a project with the projects below it, or brings it back.

A user who sees only one project and can't create any, like a customer who was shared one, needs no list of projects. `singleProjectGuard` of `@service-soft/ngx-projects/api` opens its board instead; it takes whether the user creates projects, `canWrite` of the config by default:

```typescript
{ path: 'projects', canActivate: [singleProjectGuard(() => inject(AuthService).hasPermission('projects.write'))], loadComponent: ... }
```

# The board
```html
<ngx-project-board [projectId]="projectId" [taskId]="taskId" [userId]="currentUserId" />
```

The columns of the project with its tasks as cards, built on the board of ui: each card shows its title, which links to the task, the day it is due on, marked overdue once that day is before the day it is where the board is looked at, the names of whom it is assigned to, its labels, each a badge in the color token the api names, and the task it is a part of. A column whose tasks are done says so.

An editor moves a task by dragging its card, with alt and the arrow keys on its menu button, or with the menu that button opens, which works without dragging; each move is a single request, shown before the api answers, and a move the api refuses goes to the `ErrorHandler`, and the board shows it as the api has it. Screen readers hear where the task went. The menu of a column renames it, makes its tasks done or not done, moves it back or forward, and deletes it while it is empty; a form below each column adds a task, and a button next to the name of the project opens a dialog that adds a column. Both dialogs are the forms of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity), with the `ProjectColumn` entity, which the `ProjectColumnService` creates on the board of its scope, `{ projectId }`, and renames: an app opens them with `inject(EntityDialogService).create(inject(ProjectColumnService), { scope: { projectId } })` and `edit`. Renaming asks only for the name, as the menu marks the column as done. A refusal of the api goes to the `ErrorHandler`, and the dialog stays open with what the user entered.

While `liveUpdates` of the config is on, the board subscribes to the changes of its project before it loads it, so no change falls between the two, and shows the changes of others as they arrive: moved, added and deleted tasks, columns and labels. The focus stays on the card it was on, also when that moved. When the websocket couldn't send everything it missed while it was away, the board loads again. A project deleted meanwhile says so.

With a `taskId`, the board shows [the task](#the-task) in a dialog over it, whose own comments `userId` tells apart. Its code loads once a task opens, so a board without one doesn't load it. Closing the dialog, by its button, by escape or as the task was deleted, goes to the board, after asking when its fields have changes that weren't saved; escape that closes something inside the task, like the calendar of the due date, leaves it open. Leaving a task with such changes through the router, like for one of its sub-tasks or with the back button of the browser, asks the same with `PROJECT_BOARD_ROUTE`. The board and the task share the subscription to the board.

# The task
```html
<ngx-project-task [taskId]="taskId" [userId]="currentUserId" (deleted)="backToBoard($event)">
    <button type="button" (click)="close()">Close</button>
</ngx-project-task>
```

The board shows it in a dialog. Shown on its own, what is projected into it shows beside its title, and `dirty` says whether its fields have changes that weren't saved.

The title of the task, its column, the day it is due on, the same day wherever the browser is, whom it is assigned to, its labels, the task it is a part of, and its description as markdown, rendered by the markdown of ui: html in it shows as the text it is, and links open in a new tab. These and its sub-tasks are in the tab Details, its comments, the oldest first, each with who wrote it and when, in the tab Comments, which shows how many there are, and its history from ngx-change-sets, with the names of the users of the project, in the tab History.

A commenter writes comments, as markdown. Each user changes and deletes the comments of their own, which `userId` tells apart, and an editor deletes any. An editor changes the fields of the task right away, with no form to open first: its title, description, due date, assignees, labels and the task it is a part of, saved with one button, which sends only what they changed; adds sub-tasks; and deletes it after a question, which `deleted` emits. The fields are the `ngx-entity-editor` of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) with the `ProjectTaskDetails` entity, which the `ProjectTaskDetailsService` saves; the options of the parent and the labels follow the board. Comments and changes of others arrive live like on the board; a change of the task by somebody else keeps the fields the editor changed and takes the others, and where both changed a field, it says what was saved meanwhile, with a button that takes it.

# The tasks
```html
<ngx-project-tasks [assigneeId]="currentUserId" label="My tasks" />
<ngx-project-tasks compact [pageSize]="5" [assigneeId]="currentUserId" />
```

The tasks of every project the user sees, `GET /tasks` with `resolveTasks`, the soonest due first, a page at a time, as an `ngx-entity-table` of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) that reads them with the `ProjectTaskService`: the open ones at first, by the filter of the status column, which the user removes to see the done ones as well, or changes to see only those. The filter of the title searches the titles and descriptions. A failure to load them goes to the `ErrorHandler` of the app, and the table says that they couldn't be loaded. `assigneeId` lists the tasks assigned to that user, like the user's own; without it, every task. A click on a row opens the task in a dialog on its board, see [the board](#the-board), and its title is the link there, for a new tab. Each row shows the title, its project with the ones above it, the day it is due, with a badge when it is overdue, and whether it is open or done. A change of the projects, like a task moved on a board, loads the page again. `label` names the list, its heading and what screen readers call its table, 'Tasks' by default.

`compact` shows the first page of the open tasks alone, without the heading, the filters and the pages, like on a dashboard that links to the whole list; `pageSize` says how many tasks a page has, `tasksPageSize` of the config by default, 20.

# Sharing
```ts
import { ProjectSharingComponent } from '@service-soft/ngx-projects/sharing';
```

```html
<ngx-project-sharing [projectId]="projectId" [members]="guests" />
```

The people the project itself is shared with, by name, with their email address where the api gives it, and their role, which the select changes after asking, as is ending a share. A button next to the heading shares the project by email with a role, in a dialog: at once with a member of the tenant, else by an invitation into the tenant, with a password or with a link sent by email. The api has no list of the members of a tenant to share with; give the view the ones your app knows as `members`, and a second button shares the project with one of them it isn't shared with yet. The dialogs are the forms of ngx-entity, with the `ProjectShareByEmail` and `ProjectShareWithMember` entities and their services, below the project of a `ProjectShareScope`; what the api refuses shows at its field. Sharing takes `projects.manage`, so show the view to users who have it.

# Recurring tasks
```ts
import { RecurringTasksComponent } from '@service-soft/ngx-projects/recurring-tasks';
```

```html
<ngx-project-recurring-tasks [projectId]="projectId" />
```

The recurring tasks of the project in an `ngx-entity-table` of ngx-entity, each with when it is due in words in the language of the app, like "Every year, in July, on day 31", from and until when, and whether it is paused. A row opens the recurring task in a dialog with all it holds, read-only for a viewer. An editor adds and changes them there, with a form of the recurrence of the api: every so many days, weeks, months or years, on the weekdays of a week or the day of the month, the last one included, and the month of a year, the first and the last day and the most occurrences, the time zone whose day decides when a task is created, the lead time, and what happens to a due date on a day off, the project's choice by default. A change sends only what changed, so a recurrence the user left alone doesn't count as changed. An editor pauses, resumes and deletes them with the icons of their rows, or the selected ones at once from the menu above the table.

`RecurringTask` is the entity class of the form, and `RecurringTaskService` the `EntityService` that reads and writes them through the `ProjectsService`, below the project the `scope` of the table names, for a table of your own, whose component adds it to its `providers`, as it isn't provided in the root:

```html
<ngx-entity-table label="Recurring tasks" [service]="recurringTaskService" [scope]="{ projectId }" [columns]="['title', 'startsOn']" />
```

# The working calendar
```ts
import { ProjectCalendarComponent } from '@service-soft/ngx-projects/calendar';
```

```html
<ngx-project-calendar [projectId]="projectId" canManage />
<ngx-project-calendar canManage />
```

The working calendar of a project, or without `projectId` the one of the tenant, which its projects take what they leave unset from: the working weekdays, the holiday calendar of your app, what happens to a due date on a day off, and the calendar the due dates of the tasks are written into. Each is set here or taken from above, the project above or the tenant. With `canManage` the user changes them in an `ngx-entity-editor` of ngx-entity, with the `ProjectWorkingCalendar` entity and its `ProjectWorkingCalendarService`, which saves only what they changed: a field left empty takes the value from above, which it says while it is empty, like `Above: de-by`, and the weekdays are taken from above while As above is checked, which shows them. What applies from above is the `inherited` of the calendar the api answers, of zibri 3.5. Without `canManage`, they show with what is taken from above.

The calendar of the due dates is a WebDAV connection of the tenant to a server of calendars, like its Nextcloud, and the path of a calendar on it, like `calendars/ada/projects`, or none, which also stops what a project above sets. Each due date is an event of the whole day it is due on. The view loads the connections through the `WebDavConnectionsService` of [@service-soft/ngx-web-dav](https://www.npmjs.com/package/@service-soft/ngx-web-dav), so give it the url of their routes, where `<ngx-web-dav-connections>` adds them as well:

```ts
// app.config.ts
provideWebDavConfig({ baseUrl: 'https://api.example.com/web-dav-connections' })
```

It loads them again after every change the connections view makes. Without that url, or for a user who may not list the connections, like one without `web-dav-connections.read`, the calendar of the due dates isn't changed here, and shows only where one applies, by the name of its connection, or by its id where the user may not list them. While the tenant has none, a user who may list them and change the calendar reads that the due dates are written into a calendar once a connection is added.

With `assigneeCalendars` of the config, for an api whose calendar sync has `assigneeCalendars`, like the projects plugin of zibri 3.5, the due dates of the tasks are also written into the calendar each assignee connected for themselves, like with `<ngx-web-dav-calendar-connection>` of [@service-soft/ngx-web-dav](https://www.npmjs.com/package/@service-soft/ngx-web-dav), as `Website: Fix the menu`. It is off until it is turned on: the working calendar has a field for it, On or Off, which is taken from above while it is empty, like `Above: Off`, and so do a task and a recurring task, which take it from the calendar of their project while it is empty. The tenant is off by default. Without `assigneeCalendars` the fields don't show, as the api refuses them.

# The routes of the api
Below the `baseUrl`, with the paths of the config:

| View | Routes |
|---|---|
| The projects | `GET /`, `POST /`, `POST /:projectId/archive`, `DELETE /:projectId/archive` |
| The board | `GET /:projectId/board`, `GET /:projectId/users`, `POST /:projectId/columns`, `PATCH /columns/:columnId`, `POST /columns/:columnId/move`, `DELETE /columns/:columnId`, `POST /:projectId/tasks`, `POST /tasks/:taskId/move`, and the websocket events `projects:subscribe` and `projects:unsubscribe` with `zi.projects.board` |
| The task | `GET /tasks/:taskId`, `PATCH /tasks/:taskId`, `DELETE /tasks/:taskId`, `GET /tasks/:taskId/comments`, `POST /tasks/:taskId/comments`, `PATCH /comments/:commentId`, `DELETE /comments/:commentId`, `GET /:projectId/board`, `GET /:projectId/users`, `POST /:projectId/tasks`, and the websocket events of the board |
| Sharing | `GET /:projectId/shares`, `PUT /:projectId/shares/:userId`, `POST /:projectId/shares`, `DELETE /:projectId/shares/:userId` |
| Recurring tasks | `GET /:projectId`, `GET /:projectId/recurring-tasks`, `POST /:projectId/recurring-tasks`, `PATCH /recurring-tasks/:recurringTaskId`, `DELETE /recurring-tasks/:recurringTaskId` |
| The working calendar | `GET /:projectId/calendar`, `PATCH /:projectId/calendar`, `GET /calendar`, `PATCH /calendar`, and `GET /` of the WebDAV connections at the `baseUrl` of provideWebDavConfig |

The `ProjectsService` sends the other routes of the plugin as well, like the labels and deleting a project.

# Configuration
```ts
provideProjectsConfig({
    baseUrl: 'https://api.example.com/projects',
    canWrite: true,
    projectPath: '/work/projects',
    dateFormat: { dateStyle: 'medium' }
})
```

| Value | What it is | Default |
|---|---|---|
| `baseUrl` | The url of the projects routes of your api | required |
| `paths` | The paths of the routes below it, like `board` or `recurringTasks` | those of zibri |
| `liveUpdates` | Whether the board and the task follow the changes of others over the websocket | `true` |
| `websocketEventPrefix` | What the events of the board subscriptions start with, the `eventPrefix` of your websocket controller | `'projects:'` |
| `projectPath`, `taskPath` | The route a project links to, with its id after it, and the path below its board a task opens at, with its id after it, see [the setup](#setup) | `'/projects'`, `'tasks'` |
| `canWrite`, `canManage` | See [the role of the user](#the-role-of-the-user) | `false`, `false` |
| `commentPageSize` | How many comments a task loads at once | `20` |
| `tasksPageSize` | How many tasks a page of [the tasks](#the-tasks) has while its `pageSize` isn't set | `20` |
| `assigneeCalendars` | Whether the api writes the due dates into the calendars of the assignees, which shows its fields, see [the working calendar](#the-working-calendar) | `false` |
| `dateFormat`, `dateTimeFormat` | How days and moments show, as options of `Intl.DateTimeFormat` in the `LOCALE_ID` of the app | like the date inputs of ui |
| `headingLevel` | The level of the heading of each view, its sections one below | `2` |
| `labels` | The texts, by view | English, German ships with it |

Provide it in the application config, or in a route for only that part of your app. It provides the `ProjectsService` there as well, which reads it, so the views and dialogs of that part load from its `baseUrl`. The `EntityService`s of the views, like `ProjectTaskService` or `RecurringTaskService`, aren't provided in the root: each view provides its own, and a component of yours that uses one adds it to its `providers`. Values you leave out are taken from the parent injector.

## Translating
Every text is `$localize`. German ships with the library: `locale/messages.de.xlf` of the package has a German target for each, and its `package.json` names it in `"translations"`, so a merge of the translations of an app's dependencies fills them in. Change a text with the `labels` of `provideProjectsConfig`.

# License
MIT
