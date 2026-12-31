import { Component, computed, effect, inject, input, InputSignal, Signal, TemplateRef, untracked, viewChild } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { TableRowColor } from '@service-soft/ui/table';
import { TreeTableCellContext, TreeTableColumn, TreeTableComponent } from '@service-soft/ui/tree-table';

import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzStatementView } from './e-bilanz-statement-view.model';

/**
 * A row of the table: a position, or an account below the position it is listed in.
 */
type EBilanzStatementRow = {
    /**
     * What identifies it: the element name of a position, that of its position and its index for an account.
     */
    key: string,
    /**
     * The key of the row it is below, null for a position at the top.
     */
    parent: string | null,
    /**
     * Its label.
     */
    label: string,
    /**
     * The classes of its label.
     */
    labelClasses: string,
    /**
     * The element name of a position, which shows below its label, undefined for an account.
     */
    name: string | undefined,
    /**
     * Its amount, formatted, or a dash for a position the books don't state.
     */
    amount: string,
    /**
     * Whether the books don't state it.
     */
    nil: boolean,
    /**
     * Whether a finding is about it, or about a position below it.
     */
    needsChange: boolean,
    /**
     * Whether the rows below it show at first.
     */
    expanded: boolean,
    /**
     * The id of the row of a position, which a finding links to, undefined for an account.
     */
    id: string | undefined
};

/**
 * A statement of the content of an E-Bilanz as the table it is on paper: each position with its amount, NIL for one the
 * books don't state, and the accounts it is made of below it. A position shows and hides what is below it, shown at
 * first while it states an amount other than 0. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-statement-table',
    templateUrl: './e-bilanz-statement-table.component.html',
    imports: [TreeTableComponent],
    // the table scrolls sideways where it is narrow, which it only does as the item of the grid itself.
    host: { class: 'contents' }
})
export class EBilanzStatementTableComponent {
    /**
     * The statement with its positions.
     */
    readonly statement: InputSignal<EBilanzStatementView> = input.required<EBilanzStatementView>();

    /**
     * The element a finding links to once the user chose it, whose row shows then, or undefined.
     */
    readonly revealed: InputSignal<EBilanzFindingTarget | undefined> = input<EBilanzFindingTarget>();

    /**
     * The texts of the content.
     */
    protected readonly labels: EBilanzReviewLabels = inject(E_BILANZ_CONFIG).labels.review;

    private readonly table: Signal<TreeTableComponent<EBilanzStatementRow>>
        = viewChild.required<TreeTableComponent<EBilanzStatementRow>>(TreeTableComponent);

    private readonly labelCell: Signal<TemplateRef<TreeTableCellContext<EBilanzStatementRow>>> = viewChild.required<
        TemplateRef<TreeTableCellContext<EBilanzStatementRow>>
    >('labelCell');

    private readonly amountCell: Signal<TemplateRef<TreeTableCellContext<EBilanzStatementRow>>> = viewChild.required<
        TemplateRef<TreeTableCellContext<EBilanzStatementRow>>
    >('amountCell');

    /**
     * The columns: the positions with their accounts, and their amounts.
     */
    protected readonly columns: Signal<TreeTableColumn<EBilanzStatementRow>[]> = computed(() => [
        { key: 'position', label: this.labels.position, value: row => row.label, cell: this.labelCell() },
        { key: 'amount', label: this.labels.amount, value: row => row.amount, cell: this.amountCell(), align: 'end' }
    ]);

    /**
     * Each position, followed by the accounts it is made of.
     */
    protected readonly rows: Signal<EBilanzStatementRow[]> = computed(() => {
        return this.statement().positions.flatMap(position => [
            {
                key: position.name,
                parent: position.parent,
                label: position.label,
                labelClasses: position.labelClasses,
                name: position.name,
                amount: position.amount,
                nil: position.nil,
                needsChange: position.needsChange,
                expanded: position.expandedByDefault,
                id: position.id
            },
            ...position.accounts.map((account, index): EBilanzStatementRow => ({
                key: `${position.name}#${index}`,
                parent: position.name,
                label: account.label,
                labelClasses: account.labelClasses,
                name: undefined,
                amount: account.balance,
                nil: false,
                needsChange: false,
                expanded: false,
                id: undefined
            }))
        ]);
    });

    constructor() {
        // a finding links to the row of its position, which can be below a hidden one
        effect(() => {
            const target: EBilanzFindingTarget | undefined = this.revealed();
            if (target != undefined) {
                untracked(() => this.reveal(target.id));
            }
        });
    }

    /**
     * What identifies a row.
     * @param row - The row.
     */
    protected readonly rowKey: (row: EBilanzStatementRow) => string = row => row.key;

    /**
     * The row a row is below.
     * @param row - The row.
     */
    protected readonly parentKey: (row: EBilanzStatementRow) => string | null = row => row.parent;

    /**
     * Whether a row shows what is below it at first.
     * @param row - The row.
     */
    protected readonly expanded: (row: EBilanzStatementRow) => boolean = row => row.expanded;

    /**
     * A row that needs a change is drawn in the error color, and named so in its label as well.
     * @param row - The row.
     */
    protected readonly rowColor: (row: EBilanzStatementRow) => TableRowColor | undefined = row => row.needsChange ? 'error' : undefined;

    /**
     * The id of the row of a position, which a finding links to.
     * @param row - The row.
     */
    protected readonly rowId: (row: EBilanzStatementRow) => string | undefined = row => row.id;

    private reveal(id: string): void {
        const name: string | undefined = this.statement().positions.find(position => position.id === id)?.name;
        if (name != undefined) {
            this.table().reveal(name);
        }
    }
}