/**
 * The texts of the list of tasks across projects, like the tasks assigned to the user, to translate them.
 */
export type ProjectTasksLabels = {
    /**
     * The heading of the list, and what screen readers call its table, unless the app names it.
     */
    tasks: string,
    /**
     * The search of the tasks by their title and description.
     */
    search: string,
    /**
     * The checkbox that lists the tasks that are done as well.
     */
    showDone: string,
    /**
     * The header of the column of the title.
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
     * The badge of a task that is done.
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
     * What the list says while no task matches the search.
     */
    noMatches: string
};