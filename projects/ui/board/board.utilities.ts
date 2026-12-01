import { BoardColumn } from './board-column.model';
import { BoardMoveResult } from './board-move-result.model';

/**
 * Moves the items of a board, which ui-board does for the pointer, the keyboard and the menu of a card alike.
 */
export abstract class BoardUtilities {
    /**
     * Moves an item to a place in a column, the same one or another, like the drop list of the cdk does: the item
     * leaves its place first, and goes to the index in the column it moves to.
     * @param columns - The columns of the board, which stay as they are.
     * @param from - The index of the column the item is in.
     * @param fromIndex - The index of the item in it.
     * @param to - The index of the column to move it to.
     * @param toIndex - Its index there once it moved, kept to the items the column then has.
     * @returns The columns after the move and the move, or undefined when the item stays where it is or isn't there.
     */
    static moveItem<T>(
        columns: BoardColumn<T>[],
        from: number,
        fromIndex: number,
        to: number,
        toIndex: number
    ): BoardMoveResult<T> | undefined {
        const source: BoardColumn<T> | undefined = columns[from];
        const target: BoardColumn<T> | undefined = columns[to];
        const item: T | undefined = source?.items[fromIndex];
        if (source == undefined || target == undefined || item == undefined) {
            return undefined;
        }
        const targetItems: T[] = from === to ? source.items.filter((_, index) => index !== fromIndex) : [...target.items];
        const index: number = Math.max(0, Math.min(toIndex, targetItems.length));
        if (from === to && index === fromIndex) {
            return undefined;
        }
        targetItems.splice(index, 0, item);
        const result: BoardColumn<T>[] = columns.map((column, columnIndex) => {
            if (columnIndex === to) {
                return { ...column, items: targetItems };
            }
            return columnIndex === from ? { ...column, items: column.items.filter((_, itemIndex) => itemIndex !== fromIndex) } : column;
        });
        return {
            columns: result,
            move: { item, from: source.key, to: target.key, after: index > 0 ? targetItems[index - 1] : undefined, index }
        };
    }
}