import { EntityCondition } from '@service-soft/ngx-entity/entity';

/**
 * What a button of the editor does with the entity it edits, like sending an invoice.
 */
export type EntityAction<T> = {
    /**
     * The text of the button, like 'Send'.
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
    confirm?: EntityActionConfirm
};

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