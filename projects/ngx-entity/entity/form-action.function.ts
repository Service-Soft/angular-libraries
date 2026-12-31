import { EntityActionWithForm } from './entity-action.model';
import { EntityFormAction } from './entity-form-action.model';

/**
 * Builds an action that asks for values in a form before it runs, which fits into a list of EntityActions next to
 * the ones without a form. The values that run gets are typed by the class of the form:
 * `formAction({ label: 'Reverse', form: { entity: () => JournalEntryReversal }, run: (entry, reversal) => … })`.
 * @param action - The action.
 * @returns The action, for a list of EntityActions.
 */
export function formAction<T, A extends object>(action: EntityFormAction<T, A>): EntityActionWithForm<T> {
    return {
        label: action.label,
        name: action.name,
        icon: action.icon,
        shown: action.shown,
        enabled: action.enabled,
        confirm: action.confirm,
        after: action.after,
        withForm: use => use(action)
    };
}