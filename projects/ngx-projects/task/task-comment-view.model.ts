/**
 * A comment on a task as the details of the task show it.
 */
export type TaskCommentView = {
    /**
     * The id of the comment.
     */
    id: string,
    /**
     * Who wrote it when, as it shows.
     */
    byline: string,
    /**
     * Whether its author changed it.
     */
    edited: boolean,
    /**
     * What it says, as markdown.
     */
    text: string,
    /**
     * Whether the user changes it: a comment of their own.
     */
    editable: boolean,
    /**
     * Whether the user deletes it: a comment of their own, or any for an editor.
     */
    deletable: boolean
};
