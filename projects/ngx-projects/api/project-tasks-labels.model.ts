/**
 * The texts of the list of tasks across projects, like the tasks assigned to the user, to translate them.
 */
export type ProjectTasksLabels = {
    /**
     * The heading of the list, and what screen readers call its table, unless the app names it.
     */
    tasks: string,
    /**
     * The header of the column of the title, whose filter searches the title and the description.
     */
    title: string,
    /**
     * The header of the column of the project.
     */
    project: string,
    /**
     * The header of the column of the due date.
     */
    due: string,
    /**
     * The badge of a task that is overdue.
     */
    overdue: string,
    /**
     * The header of the column of whether a task is done, which filters by it.
     */
    status: string,
    /**
     * The badge of a task that is open, and the option of its filter.
     */
    open: string,
    /**
     * The badge of a task that is done, and the option of its filter.
     */
    done: string,
    /**
     * What the list says while there is no open task.
     */
    noOpenTasks: string,
    /**
     * What the list says while there is no task at all, with the tasks that are done.
     */
    noTasks: string,
    /**
     * What the list says while no task matches the filter of the title.
     */
    noMatches: string
};