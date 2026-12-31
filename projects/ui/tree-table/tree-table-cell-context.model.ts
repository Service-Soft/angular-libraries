import { TreeTableColumn } from './tree-table-column.model';

/**
 * What the template of a cell of ui-tree-table gets: the row, as `let-row`, its column, and how deep the row is.
 */
export type TreeTableCellContext<T> = {
    /**
     * The row of the cell.
     */
    $implicit: T,
    /**
     * The column of the cell.
     */
    column: TreeTableColumn<T>,
    /**
     * How many rows are above the row in the tree, 0 for one at the top.
     */
    depth: number,
    /**
     * Whether rows are below the row.
     */
    hasChildren: boolean
};