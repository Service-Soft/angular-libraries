# Changelog

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- A task opens in a dialog over the board of its project, at `<projectPath>/<projectId>/<taskPath>/<taskId>`, in place
  of a page of its own. `taskPath` is the path below the board now, `'tasks'` by default, where it was the route of
  the page, `'/projects/tasks'`: an app that set it sets it to the path below the board, or leaves it out. The route of
  the board spreads `PROJECT_BOARD_ROUTE` of `@service-soft/ngx-projects/api`, which matches the board with and without
  a task by `taskPath`, so the board stays while a task opens and closes; the route of the task page goes. See the
  README.

### Features
- `resolveTasks` of `ProjectsService` loads a page of the tasks of the projects the caller sees, `GET /tasks`, such as
  the open ones with `done: false` (zibri 3.4).
- `@service-soft/ngx-projects/calendar`: while the tenant has no connection to a server of calendars, the form says
  that the due dates are written into a calendar once one is added, in place of a calendar to choose
  (`labels.calendar.noConnections`).
- `@service-soft/ngx-projects/tasks`: the tasks of every project the user sees, like the ones assigned to them, with
  their project and due date, each linking to its board, searched and with the done ones on request, a page at a time.
  `compact` shows the first page alone, like on a dashboard. Its texts are `labels.tasks` of the config, and the size
  of its pages, while `pageSize` isn't set, is `tasksPageSize` of the config, `20`.
- `@service-soft/ngx-projects/board`: `taskId` shows the task in a dialog, `userId` tells its own comments apart.
  Closing the dialog goes to the board, after asking when the fields have changes that weren't saved; so does leaving
  the task through the router, like for a sub-task or with the back button, which `PROJECT_BOARD_ROUTE` asks the board
  about. The code of the task loads once a task opens, and the dialog is named `labels.board.taskDialog` until the
  board loaded the title of the task.
- `@service-soft/ngx-projects/task`: the tabs Details, Comments, with their count, and History. The fields are editable
  right away and saved with one button, without an Edit button; a change of somebody else keeps the fields the user
  changed. `dirty` says whether there are changes that weren't saved, and what is projected into it shows beside the
  title.
- The board and a task over it share the subscription to the board: `subscribeToBoard` and `unsubscribeFromBoard`
  count the views, so the api is sent the first subscription and the end of the last only.

### Fixes
- Routed with `withComponentInputBinding()`, as the README shows it, the router sets every input its route has no value
  of to undefined: `@service-soft/ngx-projects/sharing` failed to load on an undefined `members`, which now shares by
  email only, and `canWrite` and `canManage` of `/projects` and `/calendar` turned false, where they now take the
  default of `provideProjectsConfig`.
- `@service-soft/ngx-projects/board`: on a narrow screen, its columns widened the page, where the board now scrolls
  them itself.
- `@service-soft/ngx-projects/task`: after saving, the fields take the values the api saved, so a value it stores
  differently than it was typed, like a title with spaces around it, no longer leaves changes that weren't saved.

## 22.4.0

First release.

### Features
- `@service-soft/ngx-projects/api`: `ProjectsService`, `ProjectBoardService`, their config and utilities.
- `@service-soft/ngx-projects/projects`: the tree of nested projects.
- `@service-soft/ngx-projects/board`: the board of a project, whose tasks move by pointer, keyboard or menu and follow
  the changes of others live.
- `@service-soft/ngx-projects/task`: a task with markdown, sub-tasks, comments and its history.
- `@service-soft/ngx-projects/sharing`, `/recurring-tasks` and `/calendar`: sharing a project, recurring tasks, and
  working calendars that sync the due dates to a WebDAV calendar.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
