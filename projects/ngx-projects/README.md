# ngx-projects
The views of the projects of your api: the tree of nested projects, the board of a project with its columns and tasks, the details of a task with its description, sub-tasks, comments and history, sharing a project with selected people like its customer, its recurring tasks, and the working calendars that keep their due dates to working days. The board and the task follow the changes of others live. Each view shows only what the role of the user allows.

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
    { path: 'projects/:projectId', loadComponent: async () => (await import('@service-soft/ngx-projects/board')).ProjectBoardComponent },
    { path: 'projects/tasks/:taskId', loadComponent: async () => (await import('@service-soft/ngx-projects/task')).ProjectTaskComponent }
];
```

Each view is an entry point of its own, so each page loads only its own code. All of them read the `ProjectsService` and the config of `@service-soft/ngx-projects/api`. A project links to its board at `projectPath` of the config with its id after it, `/projects/<id>`, and a task to its details at `taskPath`, `/projects/tasks/<id>`.

# The role of the user
The api decides on every request what the user may do, and answers a `403` otherwise; the views only leave out what the user can't do. The role of the user on a project comes from the api: the board and the task read it from the `access` of the board, `GET /:projectId/board`, and the recurring tasks from the one of the project, `GET /:projectId`. A viewer reads, a commenter also comments, an editor also moves and writes the tasks and columns. A member with `projects.read` is a viewer of every project, and with `projects.write` beside it an editor; a guest holds the role of the share of the project or of a project above it, and `fullAccess` of the `access` tells the two apart. An archived project is read only, whatever the role.

Whether the user creates, archives and manages projects isn't a role on one project, so your app passes it, like from the permissions of the user:

| Input | Of | Values | What it shows |
|---|---|---|---|
| `canWrite` | the tree | `boolean` | The form that creates projects, like with `projects.write`. `canWrite` of the config by default, `false` |
| `canManage` | the tree, the calendar | `boolean` | Archiving projects and changing working calendars, like with `projects.manage`. `canManage` of the config by default, `false` |

A member with `projects.write` creates projects: `provideProjectsConfig({ canWrite: true })`.

# The projects
```html
<ngx-projects [canWrite]="mayWrite" [canManage]="mayManage" />
```

Every project the user sees, as a tree: each links to its board, with the projects below it nested inside. A guest sees the project shared with them at the top, as they don't see the ones above it. The search keeps the projects whose name contains it, with the ones above them, and archived projects show on request, marked as archived. With `canWrite` a form creates a project, at the top or below another, which the menu of a project offers as well; with `canManage` the menu archives a project with the projects below it, or brings it back.

# The board
```html
<ngx-project-board [projectId]="projectId" />
```

The columns of the project with its tasks as cards, built on the board of ui: each card shows its title, which links to the task, the day it is due on, marked overdue once that day is before the day it is where the board is looked at, the names of whom it is assigned to, its labels, each a badge in the color token the api names, and the task it is a part of. A column whose tasks are done says so.

An editor moves a task by dragging its card, with alt and the arrow keys on its menu button, or with the menu that button opens, which works without dragging; each move is a single request, shown before the api answers, and a move the api refuses shows its message and the board as the api has it. Screen readers hear where the task went. The menu of a column renames it, makes its tasks done or not done, moves it back or forward, and deletes it while it is empty; a form below each column adds a task, and one below the board a column.

While `liveUpdates` of the config is on, the board subscribes to the changes of its project before it loads it, so no change falls between the two, and shows the changes of others as they arrive: moved, added and deleted tasks, columns and labels. The focus stays on the card it was on, also when that moved. When the websocket couldn't send everything it missed while it was away, the board loads again. A project deleted meanwhile says so.

# The task
```html
<ngx-project-task [taskId]="taskId" [userId]="currentUserId" (deleted)="backToBoard($event)" />
```

The title of the task, its column, the day it is due on, the same day wherever the browser is, whom it is assigned to, its labels, the task it is a part of, and its description as markdown, rendered by the markdown of ui: html in it shows as the text it is, and links open in a new tab. Below are its sub-tasks, its comments, the oldest first, each with who wrote it and when, and its history from ngx-change-sets, with the names of the users of the project.

A commenter writes comments, as markdown. Each user changes and deletes the comments of their own, which `userId` tells apart, and an editor deletes any. An editor changes the task: its title, description, due date, assignees, labels and the task it is a part of; adds sub-tasks; and deletes it after a question, which `deleted` emits. Comments and changes of others arrive live like on the board.

# Sharing
```ts
import { ProjectSharingComponent } from '@service-soft/ngx-projects/sharing';
```

```html
<ngx-project-sharing [projectId]="projectId" [members]="guests" />
```

The people the project itself is shared with, by name, with their email address where the api gives it, and their role, which the select changes; ending a share asks first. A form shares the project by email with a role: at once with a member of the tenant, else by an invitation into the tenant, with a password or with a link sent by email. The api has no list of the members of a tenant to share with; give the view the ones your app knows as `members`, and a second form shares the project with one of them. Sharing takes `projects.manage`, so show the view to users who have it.

# Recurring tasks
```ts
import { RecurringTasksComponent } from '@service-soft/ngx-projects/recurring-tasks';
```

```html
<ngx-project-recurring-tasks [projectId]="projectId" />
```

The recurring tasks of the project, each with when it is due in words in the language of the app, like "Every year, in July, on day 31", from and until when, how many days ahead its tasks are created, and whether it is paused. An editor adds and changes them with a form of the recurrence of the api: every so many days, weeks, months or years, on the weekdays of a week or the day of the month, the last one included, and the month of a year, the first and the last day and the most occurrences, the time zone whose day decides when a task is created, the lead time, and what happens to a due date on a day off, the project's choice by default. An editor pauses, resumes and deletes them.

# The working calendar
```ts
import { ProjectCalendarComponent } from '@service-soft/ngx-projects/calendar';
```

```html
<ngx-project-calendar [projectId]="projectId" canManage />
<ngx-project-calendar canManage />
```

The working calendar of a project, or without `projectId` the one of the tenant, which its projects take what they leave unset from: the working weekdays, the holiday calendar of your app, what happens to a due date on a day off, and the calendar the due dates of the tasks are written into. Each is set here or taken from above, the project above or the tenant, whose value shows next to it. With `canManage` the user changes them, else they show with what is taken from above.

The calendar of the due dates is a WebDAV connection of the tenant to a server of calendars, like its Nextcloud, and the path of a calendar on it, like `calendars/ada/projects`, or none, which also stops what a project above sets. Each due date is an event of the whole day it is due on. The view loads the connections through the `WebDavConnectionsService` of [@service-soft/ngx-web-dav](https://www.npmjs.com/package/@service-soft/ngx-web-dav), so give it the url of their routes, where `<ngx-web-dav-connections>` adds them as well:

```ts
// app.config.ts
provideWebDavConfig({ baseUrl: 'https://api.example.com/web-dav-connections' })
```

It loads them again after every change the connections view makes. Without that url, or for a user who may not list the connections, like one without `web-dav-connections.read`, the calendar of the due dates isn't changed here, and shows only where one applies, by the name of its connection, or by its id where the user may not list them.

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
| `projectPath`, `taskPath` | The routes a project and a task link to, with the id after them | `'/projects'`, `'/projects/tasks'` |
| `canWrite`, `canManage` | See [the role of the user](#the-role-of-the-user) | `false`, `false` |
| `commentPageSize` | How many comments a task loads at once | `20` |
| `dateFormat`, `dateTimeFormat` | How days and moments show, as options of `Intl.DateTimeFormat` in the `LOCALE_ID` of the app | like the date inputs of ui |
| `headingLevel` | The level of the heading of each view, its sections one below | `2` |
| `labels` | The texts, by view | English, German ships with it |

Provide it in the application config, or in a route for only that part of your app. Values you leave out are taken from the parent injector.

## Translating
Every text is `$localize`. German ships with the library: `locale/messages.de.xlf` of the package has a German target for each, and its `package.json` names it in `"translations"`, so a merge of the translations of an app's dependencies fills them in. Change a text with the `labels` of `provideProjectsConfig`.

# License
MIT
