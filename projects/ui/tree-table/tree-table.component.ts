import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, input, InputSignal, InputSignalWithTransform, signal, Signal, WritableSignal } from '@angular/core';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { TableRowColor } from '@service-soft/ui/table';

import { TreeTableColumn } from './tree-table-column.model';

/**
 * Where the content of a column starts.
 */
type TreeTableAlign = NonNullable<TreeTableColumn<unknown>['align']>;

/**
 * A column after the one that holds the tree, with the classes of its cells.
 */
type TreeTableColumnView<T> = {
    /**
     * The column.
     */
    column: TreeTableColumn<T>,
    /**
     * The classes of its header cell.
     */
    headerClasses: string,
    /**
     * The classes of its cells.
     */
    cellClasses: string
};

// a link to a row gives it the focus, and outlines it while it is the target.
const ROW_CLASSES: string = 'target:outline-2 target:-outline-offset-2 target:outline-primary';

// the cells of a column, by where its content starts: a number never breaks, like after the sign of a negative amount.
const HEADER_CELL_CLASSES: Record<TreeTableAlign, string> = {
    start: 'px-3 py-2 text-start text-label',
    end: 'px-3 py-2 text-end text-label'
};
const CELL_CLASSES: Record<TreeTableAlign, string> = {
    start: 'px-3 py-2 text-start tabular-nums',
    end: 'px-3 py-2 text-end whitespace-nowrap tabular-nums'
};

// a colored row is drawn on the tint of its color, like a row of ui-table.
const ROW_COLOR_CLASSES: Record<TableRowColor, string> = {
    primary: 'bg-primary-tint',
    secondary: 'bg-secondary-tint',
    success: 'bg-success-tint',
    warning: 'bg-warning-tint',
    error: 'bg-error-tint'
};

/**
 * A row of the tree that shows, with where it is in the tree.
 */
type TreeTableRowView<T> = {
    /**
     * The row.
     */
    row: T,
    /**
     * Its key.
     */
    key: string,
    /**
     * How many rows are above it in the tree.
     */
    depth: number,
    /**
     * Whether rows are below it, which it shows and hides.
     */
    hasChildren: boolean,
    /**
     * Whether the rows below it show.
     */
    expanded: boolean,
    /**
     * The classes of the row, with the ones of its color.
     */
    classes: string,
    /**
     * The id of its element, undefined for none.
     */
    id: string | undefined
};

/**
 * A table whose rows are a tree, like the positions of a balance sheet with the accounts they are made of: each row
 * below another is indented, and a row with rows below it shows and hides them by the button in its first cell. Which
 * rows show at first is up to the app, by `expanded`; what the user shows or hides after stays while the rows change,
 * like when they load again. Wider than its frame, the table scrolls sideways inside of it.
 */
@Component({
    selector: 'ui-tree-table',
    templateUrl: './tree-table.component.html',
    imports: [NgTemplateOutlet, ScrollRegionDirective],
    host: { class: 'block' }
})
export class TreeTableComponent<T> {
    /**
     * The caption of the table.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * Whether the caption is only for screen readers, like below a heading that says the same.
     */
    readonly hideLabel: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The columns, the first one of which holds the tree.
     */
    readonly columns: InputSignal<TreeTableColumn<T>[]> = input.required<TreeTableColumn<T>[]>();

    /**
     * The column that holds the tree.
     */
    protected readonly treeColumn: Signal<TreeTableColumn<T> | undefined> = computed(() => this.columns()[0]);

    /**
     * Every column with the classes of its cells.
     */
    protected readonly columnViews: Signal<TreeTableColumnView<T>[]> = computed(() => this.columns().map(column => {
        const align: TreeTableAlign = column.align ?? 'start';
        return { column, headerClasses: HEADER_CELL_CLASSES[align], cellClasses: CELL_CLASSES[align] };
    }));

    /**
     * The columns after the one that holds the tree.
     */
    protected readonly otherColumns: Signal<TreeTableColumnView<T>[]> = computed(() => this.columnViews().slice(1));

    /**
     * Every row, in the order they show in, each below the one its `parentKey` names.
     */
    readonly rows: InputSignal<T[]> = input.required<T[]>();

    /**
     * What identifies a row, which `parentKey` and `reveal` name it by.
     */
    readonly rowKey: InputSignal<(row: T) => string> = input.required<(row: T) => string>();

    /**
     * The key of the row a row is below, null or undefined for one at the top.
     */
    readonly parentKey: InputSignal<(row: T) => string | null | undefined> = input.required<(row: T) => string | null | undefined>();

    /**
     * Whether the rows below a row show until the user shows or hides them. None do by default.
     */
    readonly expanded: InputSignal<(row: T) => boolean> = input<(row: T) => boolean>(() => false);

    /**
     * The color a row is drawn on, undefined for none. Never the only cue: a cell of the row says what it means as well.
     */
    readonly rowColor: InputSignal<(row: T) => TableRowColor | undefined> = input<(row: T) => TableRowColor | undefined>(() => undefined);

    /**
     * The id of the element of a row, which a link to `#<id>` goes to, undefined for none. A row with one takes the
     * focus then, and is outlined while it is the target.
     */
    readonly rowId: InputSignal<(row: T) => string | undefined> = input<(row: T) => string | undefined>(() => undefined);

    // what the user showed or hid, by the key of the row. It outlasts new rows.
    private readonly chosen: WritableSignal<ReadonlyMap<string, boolean>> = signal(new Map());

    /**
     * The rows that show: those whose rows above all show the rows below them.
     */
    protected readonly views: Signal<TreeTableRowView<T>[]> = computed(() => {
        const rows: T[] = this.rows();
        const [rowKey, parentKey, expanded] = [this.rowKey(), this.parentKey(), this.expanded()];
        const [rowColor, rowId] = [this.rowColor(), this.rowId()];
        const chosen: ReadonlyMap<string, boolean> = this.chosen();
        const byKey: Map<string, T> = new Map(rows.map(row => [rowKey(row), row]));
        const parents: Set<string> = new Set(rows.flatMap(row => parentKey(row) ?? []));
        const isExpanded: (row: T) => boolean = row => chosen.get(rowKey(row)) ?? expanded(row);
        const views: TreeTableRowView<T>[] = [];
        for (const row of rows) {
            const ancestors: T[] = this.findAncestors(row, byKey);
            if (ancestors.every(isExpanded)) {
                const key: string = rowKey(row);
                const color: TableRowColor | undefined = rowColor(row);
                views.push({
                    row,
                    key,
                    depth: ancestors.length,
                    hasChildren: parents.has(key),
                    expanded: isExpanded(row),
                    classes: color == undefined ? ROW_CLASSES : [ROW_CLASSES, ROW_COLOR_CLASSES[color]].join(' '),
                    id: rowId(row)
                });
            }
        }
        return views;
    });

    /**
     * Shows the rows above a row, so it shows itself, like before a link goes to it.
     * @param key - The key of the row.
     */
    reveal(key: string): void {
        const rowKey: (row: T) => string = this.rowKey();
        const byKey: Map<string, T> = new Map(this.rows().map(row => [rowKey(row), row]));
        const row: T | undefined = byKey.get(key);
        if (row == undefined) {
            return;
        }
        const chosen: Map<string, boolean> = new Map(this.chosen());
        for (const ancestor of this.findAncestors(row, byKey)) {
            chosen.set(rowKey(ancestor), true);
        }
        this.chosen.set(chosen);
    }

    /**
     * Shows or hides the rows below a row.
     * @param view - The row.
     */
    protected toggle(view: TreeTableRowView<T>): void {
        this.chosen.update(chosen => new Map(chosen).set(view.key, !view.expanded));
    }

    // the rows a row is below, the nearest first. A key that names no row, or the row itself again, ends them.
    private findAncestors(row: T, byKey: Map<string, T>): T[] {
        const parentKey: (row: T) => string | null | undefined = this.parentKey();
        const ancestors: T[] = [];
        let parent: T | undefined = this.findParent(row, parentKey, byKey);
        while (parent != undefined && parent !== row && !ancestors.includes(parent)) {
            ancestors.push(parent);
            parent = this.findParent(parent, parentKey, byKey);
        }
        return ancestors;
    }

    private findParent(row: T, parentKey: (row: T) => string | null | undefined, byKey: Map<string, T>): T | undefined {
        const key: string | null | undefined = parentKey(row);
        return key == undefined ? undefined : byKey.get(key);
    }
}