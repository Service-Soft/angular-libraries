/**
 * Loads the options of a field, like from the server: called once when the field shows, with the values the form has
 * then.
 */
export type EntityOptionsLoader<T, X> = (entity: Partial<T>, parent?: object) => Promise<X[]>;

/**
 * Searches the options of a field, like on the server: called with what the user typed, empty before they type, and
 * the values the form has then.
 */
export type EntityOptionsSearch<T, X> = (search: string, entity: Partial<T>, parent?: object) => Promise<X[]>;