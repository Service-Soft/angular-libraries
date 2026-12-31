import { EntityActionForm } from './entity-action-form.model';
import { EntityActionBase } from './entity-action.model';

/**
 * An action that asks for values in a form before it runs, like the date and the reason of a reversal. Build the
 * EntityAction with formAction.
 */
export type EntityFormAction<T, A extends object> = EntityActionBase<T> & {
    /**
     * The form, whose submit button is the label of the action.
     */
    form: EntityActionForm<T, A>,
    /**
     * What it does with the entity, as the server has it, and the values of the form, which the browser checked. The
     * form waits for it while it runs: the problems of values the server refused show at their fields, any other error
     * goes on to the ErrorHandler, and the form stays open either way.
     */
    run: (entity: T, values: Partial<A>) => unknown
};