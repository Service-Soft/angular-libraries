import { EntityOptionsLoader as EntityOptionsLoaderShape, EntityOptionsSearch as EntityOptionsSearchShape } from '@service-soft/entity-form-definitions/internal';
/**
 * Loads the options of a field, like from the server: called once when the field shows, with the values the form has
 * then, in the injection context of the field, so it can inject the service it loads with.
 */
export type EntityOptionsLoader<T, X> = EntityOptionsLoaderShape<T, X>;

/**
 * Searches the options of a field, like on the server: called with what the user typed, a moment after they stopped,
 * and empty before they type, with the values the form has then, in the injection context of the field, so it can
 * inject the service it searches with.
 */
export type EntityOptionsSearch<T, X> = EntityOptionsSearchShape<T, X>;