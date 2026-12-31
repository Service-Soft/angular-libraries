/**
 * The texts of the board of a project, to translate them.
 */
export type ProjectBoardLabels = {
    /**
     * The name of the board, from the name of its project.
     */
    board: (project: string) => string,
    /**
     * What the board says while its project is archived.
     */
    archivedHint: string,
    /**
     * What the board says once its project was deleted.
     */
    deleted: string,
    /**
     * What the board says while it has no column.
     */
    noColumns: string,
    /**
     * The heading and the button of the form that adds a column.
     */
    addColumn: string,
    /**
     * The name of a column.
     */
    columnName: string,
    /**
     * The checkbox of a column whose tasks are done.
     */
    columnIsDone: string,
    /**
     * The badge of a column whose tasks are done.
     */
    done: string,
    /**
     * The item of the menu of a column that renames it, and the heading of the dialog.
     */
    renameColumn: string,
    /**
     * The item of the menu of a column that makes its tasks done.
     */
    markDone: string,
    /**
     * The item of the menu of a column that makes its tasks not done.
     */
    markNotDone: string,
    /**
     * The item of the menu of a column that moves it before the one before it.
     */
    moveColumnBack: string,
    /**
     * The item of the menu of a column that moves it after the one after it.
     */
    moveColumnForward: string,
    /**
     * The item of the menu of a column that deletes it, which only an empty one offers.
     */
    deleteColumn: string,
    /**
     * The button of a column that adds a task.
     */
    addTask: string,
    /**
     * The title of a task.
     */
    taskTitle: string,
    /**
     * The due date of a task, from the date.
     */
    due: (date: string) => string,
    /**
     * The badge of a task that is past its due date and not done.
     */
    overdue: string,
    /**
     * Whom a task is assigned to, from their names.
     */
    assignedTo: (names: string) => string,
    /**
     * The task a task is a part of, from its title.
     */
    partOf: (title: string) => string,
    /**
     * What screen readers hear once a task was added.
     */
    taskAdded: (title: string) => string,
    /**
     * What screen readers hear once a column was added.
     */
    columnAdded: (name: string) => string,
    /**
     * What the board announces when the api refused a move, which it then shows as the api has it.
     */
    moveFailed: string,
    /**
     * What screen readers call the dialog of a task open over the board until its title loaded.
     */
    taskDialog: string
};