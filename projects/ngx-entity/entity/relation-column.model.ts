/**
 * A column of the table of a relation to many entities: the key of a property of the other entity, or the key with
 * its own label and its own text, like a summary of an object.
 */
export type RelationColumn<R> = (keyof R & string) | {
    /**
     * The key of the property of the other entity.
     */
    key: keyof R & string,
    /**
     * The heading of the column. The displayName of the property by default.
     */
    label?: string,
    /**
     * The text of the cell of an entity. The value of the property as text by default.
     */
    value?: (entity: R) => string
};

/**
 * A {@link RelationColumn} as the metadata of a relation holds it, of an entity of any class.
 */
export type ResolvedRelationColumn = string | {
    /**
     * The key of the property of the other entity.
     */
    key: string,
    /**
     * The heading of the column.
     */
    label?: string,
    /**
     * The text of the cell of an entity.
     */
    value?: (entity: object) => string
};