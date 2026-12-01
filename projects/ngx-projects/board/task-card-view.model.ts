import { TaskCardLabelView } from './task-card-label-view.model';

/**
 * A task as its card on the board shows it.
 */
export type TaskCardView = {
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
    link: string[],
    /**
     * The day it is due on, as it shows, or undefined without a due date.
     */
    due: string | undefined,
    /**
     * The day it is due on, like `2027-03-01`, for the datetime of its time element.
     */
    dueOn: string | undefined,
    /**
     * Whether its due day is before the day it is where the board is looked at, and it is not done.
     */
    overdue: boolean,
    /**
     * Whom it is assigned to, or undefined for nobody.
     */
    assignees: string | undefined,
    /**
     * Its labels.
     */
    labels: TaskCardLabelView[],
    /**
     * The task it is a part of, or undefined.
     */
    partOf: string | undefined
};
