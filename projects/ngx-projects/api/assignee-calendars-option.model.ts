import { AssigneeCalendarsChoice } from './assignee-calendars-choice.type';

/**
 * A choice of whether the due dates are written into the calendars of the assignees, as an option of a select.
 */
export type AssigneeCalendarsOption = {
    /**
     * The choice in words.
     */
    label: string,
    /**
     * The choice.
     */
    value: AssigneeCalendarsChoice
};