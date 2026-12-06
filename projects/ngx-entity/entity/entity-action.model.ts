import { EntityCondition } from './entity-condition.type';

/**
 * What an item of the menu of actions at the heading of the editor does with the entity it edits, like sending an
 * invoice.
 */
export type EntityAction<T> = {
    /**
     * The text of the item, like 'Send'.
     */
    label: string,
    /**
     * What it does with the entity, as the server has it. The editor waits for it while it runs.
     */
    run: (entity: T) => unknown,
    /**
     * Whether it can be done, for every entity or a function of it. True by default.
     */
    enabled?: EntityCondition<T>,
    /**
     * The question to ask before it is done, like 'Send the invoice?'. None by default.
     */
    confirm?: EntityActionConfirm,
    /**
     * What the editor does once it ran, for an action that changes the entity, like issuing an invoice. None by default.
     */
    after?: EntityActionAfter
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
    confirmation?: string
};