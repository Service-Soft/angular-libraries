# Changelog

## 22.5.1

### Breaking changes
- `provideProjectsConfig` provides the `ProjectsService` as well, so the views and their dialogs use the config of the
  injector it is in, like a route, where they used the one of the application before. An app that extends the service
  provides its own after the config, in the same providers, with `useClass`.
- `ProjectService`, `ProjectTaskService`, `ProjectColumnService`, `ProjectTaskDetailsService`, `RecurringTaskService`,
  `ProjectWorkingCalendarService`, `ProjectShareByEmailService` and `ProjectShareWithMemberService` aren't provided in
  the root anymore: the views provide their own, and a component that injects one adds it to its `providers`.
- `ngx-project-tasks` is an `ngx-entity-table` of ngx-entity, a new peer dependency, which reads the tasks with the
  new `ProjectTaskService`:
  - Its heading is the label of the table, instead of a heading above it, and `compact` hides it.
  - A click anywhere on a row opens the task; the title is still the link to it, which looks like the other values.
  - The search and the checkbox of the done tasks are the filters of the title and the new status column: the status
    starts at the open tasks, and the user removes the filter to see the done ones as well.
  - A failure to load the tasks goes to the `ErrorHandler` of the app, and the table says that they couldn't be
    loaded, instead of the alert of the view.
  - `TaskRowView` is removed, and so are the labels `search` and `showDone` of the tasks. `status` heads the status
    column, `open` and `done` name its badges and the options of its filter.
- `ngx-project-recurring-tasks` is an `ngx-entity-table` as well, which reads and writes them with the new
  `RecurringTaskService`:
  - A row opens the recurring task in a dialog, read-only for a viewer, where an editor changes it, instead of in a form
    above the list. An editor adds one in a dialog as well.
  - A change sends only what changed, instead of the whole recurring task.
  - Its heading is the label of the table, instead of a heading above it.
  - The rule of a non-working day says what an empty one means, `projectRule`, as its placeholder, instead of below it.
  - Pause, Resume and Delete are icons of the row, and pause, resume and delete the selected ones from the menu above
    the table as well.
  - A failure to load or change them goes to the `ErrorHandler` of the app, instead of the alert of the view.
- The dialogs of the board that add and rename a column are the forms of ngx-entity, with the new `ProjectColumn`
  entity and `ProjectColumnService`, which apps open with `EntityDialogService` as well. A refusal of the api goes to
  the `ErrorHandler` and keeps the dialog open with what the user entered, instead of closing it first.
  `ProjectsService.resolveColumnsUrl` resolves the url of the columns.
- The fields of `ngx-project-task` are an `ngx-entity-editor`, with the new `ProjectTaskDetails` entity and
  `ProjectTaskDetailsService`:
  - Saving sends only the fields the user changed, instead of all of them, so a change of somebody else to another
    field stays.
  - Where somebody else saved a field the user changed as well, the field says what was saved meanwhile, with a button
    that takes it.
  - Save is at the end of the row of the form, and the hint of the description is behind the icon next to its label.
- The dialog of `ngx-projects` that creates a project is the form of ngx-entity, with the new `Project` entity and
  `ProjectService`, which apps open with `EntityDialogService.create` as well. A refusal of the api goes to the
  `ErrorHandler` and keeps the dialog open with what the user entered, instead of closing it and showing the alert of
  the view. The parent select loads the projects that aren't archived when it opens. `ProjectsService.resolveProjectsUrl`
  resolves the url of the projects.
  - `RecurringTaskView` is removed. The labels `recurrence`, `activePeriod` and `status` of the recurring tasks
    head the fields of the recurrence and the columns of the table.
- A change the api refuses, of the tree, the board, the task, the sharing and the calendar, goes to the `ErrorHandler`
  of the app, like the dialog of `@service-soft/ngx-error-handling`, instead of a message in the view:
  - Deleting a task or a comment, changing the role of a share and ending one are sent from their question, which
    stays open while the api refuses.
  - A move the board refuses is announced with `moveFailed` of the labels, once the board shows it as the api has it.
  - `ngx-projects-alerts` has no `error` anymore, and `requestFailed` of the common labels is removed.
  - `confirm` of `ProjectsViewDirective` takes the request it sends, and `resolveErrorMessage` is removed.
- The shares of the sharing are a `ui-list` of `@service-soft/ui` 22.5.1.
- The form of `ngx-project-calendar` is an `ngx-entity-editor` of ngx-entity, with the new `ProjectWorkingCalendar`
  entity, `ProjectWorkingCalendarService` and `ProjectWorkingCalendarUtilities`:
  - A value left empty is taken from above, and its field says what that is while it is empty, instead of a checkbox
    of each value that shows its field once it is unchecked. The weekdays keep the checkbox As above, which shows the
    weekdays from above. The calendar of the due dates is a select of none and the connections, and its path shows
    once a connection is chosen.
  - What applies from above is the new `inherited` of the calendar of zibri 3.5, so it shows also for a value the
    calendar sets itself.
  - Saving sends only what the user changed, instead of every value, and Save is enabled once they changed one.
  - The label `calendarConnection` is removed: the select of the connection is labelled `calendarSync`.
- The forms of the sharing that share by email and with a member are dialogs, opened by buttons next to the heading,
  instead of forms below the shares. They are the forms of ngx-entity, with the new `ProjectShareByEmail` and
  `ProjectShareWithMember` entities and their `ProjectShareByEmailService` and `ProjectShareWithMemberService`,
  below the project of a `ProjectShareScope`. What the api refuses shows at its field, and a refusal of the request
  goes to the `ErrorHandler` and keeps the dialog open with what the user entered.
- `ngx-projects` shows the projects as cards instead of a tree, and needs zibri 3.5, which lists what is open on each
  project:
  - The projects at the top without any below them come first, then a section for each other one at the top, with a
    card for each project directly below it. A card shows the description of its project as plain text cut off after
    two lines, how many tasks of it and the projects below it are open, how many of them are overdue, when the next one
    is due, who the project is shared with, and the projects directly below it as rows. Deeper projects show on a
    page of the project above them: with the new `parentId`, the view is the page of the projects directly below it,
    which creates one below it as well.
  - The search keeps the cards whose project, or a project below it, has a name containing it, and every card of a
    section whose project has.
  - The archived projects are a tab of their own instead of showing on request: the label `includeArchived` is
    removed, and `activeProjects`, `archivedProjects`, `noArchivedProjects`, `subProjects`, `noSubProjects`, `openTasks`,
    `overdueTasks`, `nextDue`, `nothingDue`, `sharedWith` and `createBelow` are new.
  - `ProjectsService.resolveProjects` and `resolveAllProjects` answer the projects as `ProjectWithSummaryModel` of
    zibri-contract, and so does `project` of a `ProjectNode`.
- Requires the `zibri-contract` of zibri 3.5, whose `WorkingCalendarModel` has `assigneeCalendars`: a calendar of
  your own, like in a test, adds it to `own`, `effective` and `inherited`.

### Features
- `assigneeCalendars` of `provideProjectsConfig`, for an api that writes the due dates of the tasks into the calendars
  of their assignees as well, like the projects plugin of zibri 3.5. It shows a field On or Off in the working
  calendar, a task and a recurring task, which is taken from above while it is empty. `AssigneeCalendarsChoice`,
  `AssigneeCalendarsOption` and `AssigneeCalendarsUtilities` of `@service-soft/ngx-projects/api` turn its choice into
  the value of the api and back, and its texts are the new common labels `assigneeCalendars`, `assigneeCalendarsHint`,
  `assigneeCalendarsChoices` and `projectAssigneeCalendars`.
- `singleProjectGuard` of `@service-soft/ngx-projects/api` opens the board of the only project a user sees instead of
  the projects, like for a customer who was shared one, when they can't create projects.
- `ProjectTreeUtilities.findNode` finds a project of the tree at any depth.
- `RecurringTask` and `RecurringTaskRecurrence` of `@service-soft/ngx-projects/recurring-tasks`, the entity classes of
  the form of a recurring task, and `RecurringTaskService`, the `EntityService` of them below the project of its
  `RecurringTaskScope`. `RecurringTaskUtilities` turns them into the models of the api and back, and
  `resolveRecurringTasksUrl` of the `ProjectsService` resolves their url.
- `ProjectTask` of `@service-soft/ngx-projects/tasks`, the entity class of a task of the list across projects, and
  `ProjectTaskService`, the `EntityService` that reads a page of them, filtered by title and description, whether
  they are done and their assignee. `resolveTasksUrl` of the `ProjectsService` resolves their url.
- `disabled` of `ngx-project-weekdays`, for weekdays that only show.
- The assignees and labels of a task are chosen in a searchable multi select instead of chips.
- `ngx-projects` creates a project in a dialog, which a button next to its heading opens, and `Add a project below` of
  the menu of a project with that project chosen, instead of in a form below the tree.
- The board adds a column in a dialog, which a button next to the name of the project opens, instead of in a form below
  the board.
- The labels `changeRoleQuestion`, `changeRoleWarning` and `changeRoleConfirm` of the sharing.

### Fixes
- The buttons that change and delete a comment, the one that deletes a task and the one that closes it on the board are
  icons, named like before.
- The sharing asks before it changes the role of a share, which may take away what its user may do, the user's own
  share too, and shows the role of the share again when the user cancels, instead of changing it at once.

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
