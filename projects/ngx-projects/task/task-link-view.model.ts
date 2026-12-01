/**
 * A task linked from the details, like a sub-task.
 */
export type TaskLinkView = {
    /**
     * The id of the task.
     */
    id: string,
    /**
     * Its title.
     */
    title: string,
    /**
     * The link to its details.
     */
    link: string[]
};