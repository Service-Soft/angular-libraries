/**
 * An item the user moved on a board: by pointer, by keyboard or by the menu of the item.
 */
export type BoardMove<T> = {
    /**
     * The item moved.
     */
    item: T,
    /**
     * The key of the column it was in.
     */
    from: string,
    /**
     * The key of the column it is in now, the same one for a move inside of a column.
     */
    to: string,
    /**
     * The item it is after now, or undefined for the first item of its column.
     */
    after: T | undefined,
    /**
     * Its place in the column it is in now, counting from 0.
     */
    index: number
};
