/**
 * The paths of the routes of the projects below the baseUrl: a project at `<baseUrl>/<id>`, its board at
 * `<baseUrl>/<id>/<board>`, a task at `<baseUrl>/<tasks>/<id>`, and so on.
 */
export type ProjectsPaths = {
    /**
     * Below a project: its columns, labels and tasks with the users they are assigned to. 'board' by default.
     */
    board: string,
    /**
     * Below a project: the users who see it, to assign a task to. 'users' by default.
     */
    users: string,
    /**
     * Below a project: adds a column. Below the baseUrl: each column by its id. 'columns' by default.
     */
    columns: string,
    /**
     * Below a project: creates a task. Below the baseUrl: each task by its id. 'tasks' by default.
     */
    tasks: string,
    /**
     * Below a project: adds a label. Below the baseUrl: each label by its id. 'labels' by default.
     */
    labels: string,
    /**
     * Below a task: its comments. Below the baseUrl: each comment by its id. 'comments' by default.
     */
    comments: string,
    /**
     * Below a project: its shares, and each by the id of its user. 'shares' by default.
     */
    shares: string,
    /**
     * Below a project: archives it with a POST and brings it back with a DELETE. 'archive' by default.
     */
    archive: string,
    /**
     * Below a task or a column: moves it with a POST. 'move' by default.
     */
    move: string,
    /**
     * Below a project: its recurring tasks. Below the baseUrl: each by its id. 'recurring-tasks' by default.
     */
    recurringTasks: string,
    /**
     * Below a project: its working calendar. Below the baseUrl: the one of the tenant. 'calendar' by default.
     */
    calendar: string
};
