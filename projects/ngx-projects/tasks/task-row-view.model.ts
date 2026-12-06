/**
 * A task as a row of the list of tasks across projects shows it.
 */
export type TaskRowView = {
    /**
     * The id of the task.
     */
    id: string,
    /**
     * Its title.
     */
    title: string,
    /**
     * The link that opens it in a dialog over the board of its project.
     */
    link: string[],
    /**
     * The names of its project and the ones above it.
     */
    project: string,
    /**
     * The day it is due, like `2027-07-31`, or undefined.
     */
    dueOn: string | undefined,
    /**
     * The day it is due as the app writes it, or an empty string.
     */
    due: string,
    /**
     * Whether it is due before today and not done.
     */
    overdue: boolean,
    /**
     * Whether it is done.
     */
    done: boolean
};