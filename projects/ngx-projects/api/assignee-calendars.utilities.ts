/* eslint-disable unicorn/no-null -- the api takes the value from above when it is null */
import { AssigneeCalendarsChoice } from './assignee-calendars-choice.type';
import { AssigneeCalendarsOption } from './assignee-calendars-option.model';
import { ProjectsCommonLabels } from './projects-common-labels.model';

/**
 * Turns whether the due dates are written into the calendars of the assignees, as the api has it, into the choice of a
 * form and back: true as `on`, false as `off`, and null, which takes it from above, as nothing chosen.
 */
export abstract class AssigneeCalendarsUtilities {
    /**
     * Gets the choice of a form from the value of the api.
     * @param value - The value of the api, null or undefined to take it from above.
     * @returns The choice, or undefined to take it from above.
     */
    static getChoice(value: boolean | null | undefined): AssigneeCalendarsChoice | undefined {
        if (value == undefined) {
            return undefined;
        }
        return value ? 'on' : 'off';
    }

    /**
     * Gets the value of the api from the choice of a form.
     * @param choice - The choice, or undefined to take it from above.
     * @returns The value, null to take it from above.
     */
    static getValue(choice: AssigneeCalendarsChoice | undefined): boolean | null {
        return choice == undefined ? null : choice === 'on';
    }

    /**
     * Gets the choices of a select, named by the texts of the projects.
     * @param labels - The texts several views share.
     * @returns `on`, then `off`.
     */
    static getOptions(labels: ProjectsCommonLabels): AssigneeCalendarsOption[] {
        return [
            { label: labels.assigneeCalendarsChoices.on, value: 'on' },
            { label: labels.assigneeCalendarsChoices.off, value: 'off' }
        ];
    }
}