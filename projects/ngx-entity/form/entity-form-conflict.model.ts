/**
 * A value someone else saved meanwhile where the user changed the value as well, which an entity form shows at its
 * field with a button that takes it.
 */
export type EntityFormConflict<T> = {
    /**
     * The key of the value, like that of a problem.
     */
    key: string,
    /**
     * The value that was saved meanwhile.
     */
    value: unknown,
    /**
     * The entity as it was saved meanwhile, which the text of the value may need, like the other entity of a relation.
     */
    entity: Partial<T>
};