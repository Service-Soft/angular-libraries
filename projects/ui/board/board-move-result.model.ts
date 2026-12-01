import { BoardColumn } from './board-column.model';
import { BoardMove } from './board-move.model';

/**
 * The columns of a board after a move, and the move, as ui-board emits it.
 */
export type BoardMoveResult<T> = {
    /**
     * Every column, with the item at its new place.
     */
    columns: BoardColumn<T>[],
    /**
     * What moved where.
     */
    move: BoardMove<T>
};
