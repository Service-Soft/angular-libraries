import { ProjectBoardMessageModel, ProjectBoardModel, ProjectColumnModel, TaskModel } from 'zibri-contract';

/**
 * An item of a board that has an id, like a task, a column or a label.
 */
type BoardRow = {
    /**
     * Its id.
     */
    id: string
};

/**
 * Keeps a board as the api has it: applies the changes of its live updates, and places a task the user moved.
 */
export abstract class ProjectBoardUtilities {
    /**
     * Applies a change of the live updates to a board. A change that was applied already, like the one of a request of
     * this app, changes nothing, so the order a change and the answer of its request arrive in doesn't matter.
     * @param board - The board, which stays as it is.
     * @param message - The change, of this board or of another one, which changes nothing.
     * @returns The board with the change.
     */
    static applyMessage(board: ProjectBoardModel, message: ProjectBoardMessageModel): ProjectBoardModel {
        if (message.projectId !== board.project.id) {
            return board;
        }
        switch (message.type) {
            case 'project-updated': {
                return { ...board, project: message.project };
            }
            case 'project-deleted': {
                return board;
            }
            case 'task-created':
            case 'task-updated':
            case 'task-moved': {
                return this.applyTask(board, message.task);
            }
            case 'task-deleted': {
                // the tasks that were a part of it are a part of nothing from then on, as the api keeps them
                const tasks: TaskModel[] = board.tasks
                    .filter(task => task.id !== message.taskId)
                    .map(task => task.parentTaskId === message.taskId ? { ...task, parentTaskId: undefined } : task);
                return { ...board, tasks };
            }
            case 'column-created':
            case 'column-updated': {
                const columns: ProjectColumnModel[] = this.replace(board.columns, message.column)
                    .sort((a, b) => a.position - b.position);
                return { ...board, columns };
            }
            case 'column-deleted': {
                return { ...board, columns: board.columns.filter(column => column.id !== message.columnId) };
            }
            case 'label-created':
            case 'label-updated': {
                return { ...board, labels: this.replace(board.labels, message.label).sort((a, b) => a.name.localeCompare(b.name)) };
            }
            case 'label-deleted': {
                return {
                    ...board,
                    labels: board.labels.filter(label => label.id !== message.labelId),
                    tasks: board.tasks.map(task => task.labelIds.includes(message.labelId)
                        ? { ...task, labelIds: task.labelIds.filter(id => id !== message.labelId) }
                        : task)
                };
            }
            case 'comment-created':
            case 'comment-updated':
            case 'comment-deleted': {
                return board;
            }
        }
    }

    /**
     * Puts a task into a board as it is now, like the answer of a request, in place of the one it had.
     * @param board - The board.
     * @param task - The task, with or without its change sets.
     * @returns The board with the task.
     */
    static applyTask(board: ProjectBoardModel, task: Omit<TaskModel, 'changeSets'>): ProjectBoardModel {
        return { ...board, tasks: this.replace<TaskModel>(board.tasks, task) };
    }

    /**
     * Moves a task the way the api will: into the column and after the task given, at a position between its new
     * neighbours, so the board shows the move before the api answered it.
     * @param board - The board.
     * @param taskId - The id of the task.
     * @param columnId - The column it moves into.
     * @param afterTaskId - The task of that column it goes after, or undefined to put it first.
     * @returns The board with the task moved.
     */
    static moveTask(board: ProjectBoardModel, taskId: string, columnId: string, afterTaskId: string | undefined): ProjectBoardModel {
        const task: TaskModel | undefined = board.tasks.find(candidate => candidate.id === taskId);
        if (task == undefined) {
            return board;
        }
        const column: TaskModel[] = this.findColumnTasks(board, columnId).filter(candidate => candidate.id !== taskId);
        const afterIndex: number = afterTaskId == undefined ? -1 : column.findIndex(candidate => candidate.id === afterTaskId);
        const before: TaskModel | undefined = afterIndex === -1 ? undefined : column[afterIndex];
        const after: TaskModel | undefined = column[afterIndex + 1];
        const position: number = this.resolvePosition(before?.position, after?.position);
        return this.applyTask(board, { ...task, columnId, position });
    }

    /**
     * Finds the tasks of a column, in their order.
     * @param board - The board.
     * @param columnId - The id of the column.
     * @returns The tasks, the lowest position first.
     */
    static findColumnTasks(board: ProjectBoardModel, columnId: string): TaskModel[] {
        return board.tasks.filter(task => task.columnId === columnId).sort((a, b) => a.position - b.position);
    }

    // the middle between two neighbours, one step before the first or after the last, like the api places a task
    private static resolvePosition(before: number | undefined, after: number | undefined): number {
        if (before != undefined && after != undefined) {
            return (before + after) / 2;
        }
        if (before != undefined) {
            return before + 1;
        }
        return after == undefined ? 0 : after - 1;
    }

    private static replace<T extends BoardRow>(rows: T[], row: T): T[] {
        return rows.some(candidate => candidate.id === row.id)
            ? rows.map(candidate => candidate.id === row.id ? row : candidate)
            : [...rows, row];
    }
}