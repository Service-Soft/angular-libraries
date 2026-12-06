/**
 * The texts of the details of a task, to translate them.
 */
export type ProjectTaskLabels = {
    /**
     * The title of a task.
     */
    title: string,
    /**
     * What a task is about.
     */
    description: string,
    /**
     * The hint of the description and of a comment, which are markdown.
     */
    markdownHint: string,
    /**
     * What a task without a description shows.
     */
    noDescription: string,
    /**
     * The day a task is due on.
     */
    dueOn: string,
    /**
     * What a task without a due date shows.
     */
    noDueDate: string,
    /**
     * Whom a task is assigned to.
     */
    assignees: string,
    /**
     * What a task assigned to nobody shows.
     */
    nobody: string,
    /**
     * The labels of a task.
     */
    labels: string,
    /**
     * What a task without labels shows.
     */
    noLabels: string,
    /**
     * The column a task is in.
     */
    column: string,
    /**
     * The task a task is a part of.
     */
    parent: string,
    /**
     * The option of the parent of a task that is a part of none.
     */
    noParent: string,
    /**
     * The heading of the tasks that are a part of a task.
     */
    subtasks: string,
    /**
     * What a task without sub-tasks shows.
     */
    noSubtasks: string,
    /**
     * The form that adds a sub-task.
     */
    addSubtask: string,
    /**
     * The heading of the comments, and the button that writes one.
     */
    comments: string,
    /**
     * What a task without comments shows.
     */
    noComments: string,
    /**
     * The text of a comment, and the button that writes it.
     */
    comment: string,
    /**
     * Who wrote a comment when, from the name and the date.
     */
    commentedBy: (name: string, date: string) => string,
    /**
     * The mark of a comment its author changed.
     */
    edited: string,
    /**
     * The button that loads more comments.
     */
    moreComments: string,
    /**
     * The heading of the history of a task.
     */
    history: string,
    /**
     * Who made a change of the system.
     */
    system: string,
    /**
     * The button that deletes a task.
     */
    deleteTask: string,
    /**
     * The question before deleting a task.
     */
    deleteTaskQuestion: string,
    /**
     * What deleting a task does, asked before.
     */
    deleteTaskWarning: string,
    /**
     * The question before deleting a comment.
     */
    deleteCommentQuestion: string,
    /**
     * What the view says once the task was deleted.
     */
    taskDeleted: string,
    /**
     * What screen readers hear once the task was saved.
     */
    saved: string,
    /**
     * What screen readers hear once a comment was written.
     */
    commented: string,
    /**
     * The tab of the fields, the description and the sub-tasks of a task.
     */
    details: string,
    /**
     * The tab of the comments, from how many there are.
     */
    commentsTab: (count: number) => string,
    /**
     * The button that closes a task opened over its board.
     */
    close: string,
    /**
     * The question before closing a task with changes that weren't saved.
     */
    discardQuestion: string,
    /**
     * What closing a task with changes that weren't saved does, asked before.
     */
    discardWarning: string,
    /**
     * The button that closes a task without saving its changes.
     */
    discard: string
};