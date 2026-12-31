import { TemplateRef } from '@angular/core';

import { TreeTableCellContext } from './tree-table-cell-context.model';

/**
 * A column of ui-tree-table. The first one holds the tree: each of its cells is indented by the depth of its row and
 * has the button that shows and hides the rows below it.
 */
export type TreeTableColumn<T> = {
    /**
     * What identifies the column, like 'amount'.
     */
    key: string,
    /**
     * The header of the column.
     */
    label: string,
    /**
     * The text of the cell of a row, like its name or its amount formatted for the user.
     */
    value: (row: T) => string,
    /**
     * A template for cells that need more than the text, like an icon beside it. It gets the row as `let-row`.
     */
    cell?: TemplateRef<TreeTableCellContext<T>>,
    /**
     * Where the content of the column starts. Numbers read best aligned to the end.
     */
    align?: 'start' | 'end'
};