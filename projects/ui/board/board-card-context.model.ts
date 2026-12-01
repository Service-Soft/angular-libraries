import { BoardColumn } from './board-column.model';

/**
 * What the template of a card of ui-board gets: the item, as `let-item`, and the column it is in.
 */
export type BoardCardContext<T> = {
    /**
     * The item of the card.
     */
    $implicit: T,
    /**
     * The column the card is in.
     */
    column: BoardColumn<T>
};
