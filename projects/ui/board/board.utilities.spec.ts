import { describe, expect, test } from 'vitest';

import { BoardColumn } from './board-column.model';
import { BoardMoveResult } from './board-move-result.model';
import { BoardUtilities } from './board.utilities';

const COLUMNS: BoardColumn<string>[] = [
    { key: 'todo', label: 'To do', items: ['a', 'b', 'c'] },
    { key: 'done', label: 'Done', items: ['d'] }
];

describe('BoardUtilities', () => {
    test('moves an item inside of its column to the index it has once it moved, and names the item before it', () => {
        const result: BoardMoveResult<string> | undefined = BoardUtilities.moveItem(COLUMNS, 0, 0, 0, 2);

        expect(result?.columns[0]?.items).toEqual(['b', 'c', 'a']);
        expect(result?.move).toEqual({ item: 'a', from: 'todo', to: 'todo', after: 'c', index: 2 });
        // the columns given stay as they are
        expect(COLUMNS[0]?.items).toEqual(['a', 'b', 'c']);
    });

    test('moves an item into another column, first or at an index past its end', () => {
        expect(BoardUtilities.moveItem(COLUMNS, 0, 1, 1, 0)).toEqual({
            columns: [{ ...COLUMNS[0], items: ['a', 'c'] }, { ...COLUMNS[1], items: ['b', 'd'] }],
            move: { item: 'b', from: 'todo', to: 'done', after: undefined, index: 0 }
        });
        expect(BoardUtilities.moveItem(COLUMNS, 0, 1, 1, 5)?.move).toEqual({ item: 'b', from: 'todo', to: 'done', after: 'd', index: 1 });
    });

    test('moves nothing to the place an item is at, and nothing that isn\'t there', () => {
        expect(BoardUtilities.moveItem(COLUMNS, 0, 1, 0, 1)).toBeUndefined();
        expect(BoardUtilities.moveItem(COLUMNS, 0, 3, 1, 0)).toBeUndefined();
        expect(BoardUtilities.moveItem(COLUMNS, 2, 0, 1, 0)).toBeUndefined();
    });
});
