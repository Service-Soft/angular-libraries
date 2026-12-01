import { RecurringTaskModel } from 'zibri-contract';

/**
 * A recurring task as the list shows it.
 */
export type RecurringTaskView = {
    /**
     * The recurring task.
     */
    recurringTask: RecurringTaskModel,
    /**
     * When it is due, in words.
     */
    summary: string,
    /**
     * When its occurrences start and end, and how long ahead they are created.
     */
    details: string,
    /**
     * Whether it is paused.
     */
    paused: boolean
};
