/**
 * Loads the options of a field, like from the server: called once when the field shows, with the values the form has
 * then, in the injection context of the field, so it can inject the service it loads with.
 */
export type EntityOptionsLoader<T, X> = (entity: Partial<T>) => Promise<X[]>;