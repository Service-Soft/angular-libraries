import { BoardColumn } from './board-column.model';

/**
 * What the templates of the header and the footer of a column of ui-board get: the column, as `let-column`, its place
 * and how many columns there are, like for actions that move the column.
 */
export type BoardColumnContext<T> = {
    /**
     * The column.
     */
    $implicit: BoardColumn<T>,
    /**
     * Its place on the board, counting from 0.
     */
    index: number,
    /**
     * How many columns the board has.
     */
    count: number
};
