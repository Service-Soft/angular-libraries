import { EntityActionConfirm } from './entity-action.model';

/**
 * The question before an action is done, the same for every entity or a function of it, which asks nothing for an
 * entity it resolves undefined for, like a user that is deactivated already, and asks in red for the others with
 * `{ title: 'Deactivate the user', color: 'error' }`.
 */
export type EntityActionConfirmInput<T> = EntityActionConfirm | ((entity: T) => EntityActionConfirm | undefined);