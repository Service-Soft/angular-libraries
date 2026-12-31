import { Component, computed, inject, input, InputSignal, Signal, TemplateRef, viewChild } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingStatementLabels } from '@service-soft/ngx-bookkeeping/api';
import { TreeTableCellContext, TreeTableColumn, TreeTableComponent } from '@service-soft/ui/tree-table';

import { StatementPositionView } from './statement-position-view.model';
import { StatementView } from './statement-view.model';

/**
 * The table of a statement: its positions in their order, each with its amount and the one of the fiscal year before,
 * and the accounts reported in it below it. A position shows and hides what is below it, shown at first while its
 * amount isn't 0. Only used by the statement.
 */
@Component({
    selector: 'ngx-statement-table',
    templateUrl: './statement-table.component.html',
    imports: [TreeTableComponent],
    host: { class: 'block' }
})
export class StatementTableComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The statement.
     */
    readonly statement: InputSignal<StatementView> = input.required<StatementView>();

    /**
     * The texts of the statements.
     */
    protected readonly labels: BookkeepingStatementLabels = this.config.labels.statements;

    private readonly labelCell: Signal<TemplateRef<TreeTableCellContext<StatementPositionView>>> = viewChild.required<
        TemplateRef<TreeTableCellContext<StatementPositionView>>
    >('labelCell');

    /**
     * The columns: the positions, their amounts, and their amounts in the fiscal year before, if the statement has
     * them.
     */
    protected readonly columns: Signal<TreeTableColumn<StatementPositionView>[]> = computed(() => {
        const statement: StatementView = this.statement();
        const columns: TreeTableColumn<StatementPositionView>[] = [
            { key: 'position', label: this.labels.position, value: row => row.label, cell: this.labelCell() },
            { key: 'amount', label: statement.currentLabel, value: row => row.amount, align: 'end' }
        ];
        if (statement.previousLabel != undefined) {
            columns.push({ key: 'previousAmount', label: statement.previousLabel, value: row => row.previousAmount, align: 'end' });
        }
        return columns;
    });

    /**
     * What identifies a row.
     * @param row - The row.
     */
    protected readonly rowKey: (row: StatementPositionView) => string = row => row.id;

    /**
     * The row a row is below.
     * @param row - The row.
     */
    protected readonly parentKey: (row: StatementPositionView) => string | null = row => row.parentId;

    /**
     * Whether a row shows what is below it at first.
     * @param row - The row.
     */
    protected readonly expanded: (row: StatementPositionView) => boolean = row => row.expanded;
}