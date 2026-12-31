/**
 * The text of an action, the same for every entity or a function of it, like
 * `task => task.done ? 'Reopen' : 'Finish'`.
 */
export type EntityActionLabel<T> = string | ((entity: T) => string);