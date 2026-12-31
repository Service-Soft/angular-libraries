import { ProjectRole } from 'zibri-contract';

import { AssigneeCalendarsChoice } from './assignee-calendars-choice.type';

/**
 * The texts several views of the projects show, to translate them.
 */
export type ProjectsCommonLabels = {
    /**
     * What screen readers read while a view loads.
     */
    loading: string,
    /**
     * What a view says when what it shows couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * A user whose name the api didn't give.
     */
    unknownUser: string,
    /**
     * The badge of an archived project.
     */
    archived: string,
    /**
     * What each role is called.
     */
    roles: Record<ProjectRole, string>,
    /**
     * The button that saves a form.
     */
    save: string,
    /**
     * The button that ends a form or a question without doing anything.
     */
    cancel: string,
    /**
     * The button that changes something.
     */
    edit: string,
    /**
     * The button that deletes something.
     */
    delete: string,
    /**
     * The name of a menu of actions, from what it is of.
     */
    actionsOf: (name: string) => string,
    /**
     * Whether the due dates are written into the calendars of the assignees, in a form.
     */
    assigneeCalendars: string,
    /**
     * The hint of whether the due dates are written into the calendars of the assignees.
     */
    assigneeCalendarsHint: string,
    /**
     * Each choice of whether the due dates are written into the calendars of the assignees in words.
     */
    assigneeCalendarsChoices: Record<AssigneeCalendarsChoice, string>,
    /**
     * What a task or a recurring task that chooses nothing writes into the calendars of its assignees.
     */
    projectAssigneeCalendars: string
};