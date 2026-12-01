/**
 * A column of a board, like 'To do', with the items it holds in their order.
 */
export type BoardColumn<T> = {
    /**
     * What tells the column apart from the others, like its id. A move names the columns by it.
     */
    key: string,
    /**
     * The name of the column, its heading.
     */
    label: string,
    /**
     * The items of the column, the first at the top.
     */
    items: T[]
};
