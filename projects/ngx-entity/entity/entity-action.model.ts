import { ButtonColor } from '@service-soft/ui/button';
import { IconDefinition } from '@service-soft/ui/icon';

import { EntityActionConfirmInput } from './entity-action-confirm-input.type';
import { EntityActionLabel } from './entity-action-label.type';
import { EntityCondition } from './entity-condition.type';
import { EntityFormAction } from './entity-form-action.model';

/**
 * What an item of the menu of actions at the heading of the editor does with the entity it edits, like sending an
 * invoice. One that asks for values first, like the date of a reversal, is built with formAction.
 */
export type EntityAction<T> = EntityRunAction<T> | EntityActionWithForm<T>;

/**
 * What every action has, with or without a form.
 */
export type EntityActionBase<T> = {
    /**
     * The text of the item, like 'Send', or a function of the entity, like
     * `user => user.deactivated ? 'Activate' : 'Deactivate'`.
     */
    label: EntityActionLabel<T>,
    /**
     * What screen readers call its button in a row of a table, a function of the entity, like the label with the name of
     * a user in a sentence of its own. By default the label and the first value of the row.
     */
    name?: (entity: T) => string,
    /**
     * The icon of its button when it is the only action of a row of a table, which then shows the icon in place of the
     * label, like a pause for 'Pause', named by name for screen readers. A single Font Awesome icon, like
     * `import { faPause } from '@fortawesome/free-solid-svg-icons/faPause'`. The label by default, and always in a menu.
     */
    icon?: IconDefinition,
    /**
     * Whether it is offered for an entity at all, for every entity or a function of it, like correcting only an invoice
     * that was issued. True by default. One that is offered but can't be done right now says so with enabled.
     */
    shown?: EntityCondition<T>,
    /**
     * Whether it can be done, for every entity or a function of it. True by default.
     */
    enabled?: EntityCondition<T>,
    /**
     * The question to ask before it is done, like 'Send the invoice?', after the form of an action that has one, or a
     * function of the entity, which asks nothing when it resolves undefined. None by default.
     */
    confirm?: EntityActionConfirmInput<T>,
    /**
     * What the editor does once it ran, for an action that changes the entity, like issuing an invoice. None by default.
     */
    after?: EntityActionAfter
};

/**
 * An action that runs right away, or after its question.
 */
export type EntityRunAction<T> = EntityActionBase<T> & {
    /**
     * What it does with the entity, as the server has it. The editor waits for it while it runs.
     */
    run: (entity: T) => unknown
};

/**
 * An action with a form, as formAction builds it: the values of the form are only known to the function it holds,
 * so actions with forms of different values fit into one list.
 */
export type EntityActionWithForm<T> = EntityActionBase<T> & {
    /**
     * Calls the function with the action as formAction got it.
     */
    withForm: <R>(use: <A extends object>(action: EntityFormAction<T, A>) => R) => R
};

/**
 * What the editor does once an action ran: `'close'` closes it, like a dialog, whose table then loads its page again,
 * and `'reload'` loads the entity again and shows it as the server has it now, asking again whether it may be changed
 * and deleted. Changes the user didn't save are lost either way.
 */
export type EntityActionAfter = 'close' | 'reload';

/**
 * The question before an action is done.
 */
export type EntityActionConfirm = {
    /**
     * The question.
     */
    title: string,
    /**
     * The text below it, one paragraph per item.
     */
    paragraphs?: string[],
    /**
     * The label of a checkbox the user has to check before they can confirm.
     */
    confirmation?: string,
    /**
     * The label of the button that cancels. By default `confirmCancelLabel` of provideEntityFormConfig.
     */
    cancelLabel?: string,
    /**
     * The color of the button that confirms, like 'error' for an action that takes something away. Primary by default.
     */
    color?: ButtonColor
};