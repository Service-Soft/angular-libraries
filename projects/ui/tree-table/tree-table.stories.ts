import { Component, computed, input, InputSignal, Signal, TemplateRef, viewChild } from '@angular/core';
import { TableRowColor } from '@service-soft/ui/table';
import { Meta, StoryObj } from '@storybook/angular';

import { TreeTableCellContext } from './tree-table-cell-context.model';
import { TreeTableColumn } from './tree-table-column.model';
import { TreeTableComponent } from './tree-table.component';

type Position = {
    key: string,
    parent?: string,
    label: string,
    amount: number,
    previous: number,
    isAccount?: boolean
};

const POSITIONS: Position[] = [
    { key: 'assets', label: 'Assets', amount: 14640, previous: 13450 },
    { key: 'fixed', parent: 'assets', label: 'Fixed assets', amount: 1800, previous: 0 },
    { key: 'equipment', parent: 'fixed', label: 'Office equipment', amount: 1800, previous: 0 },
    { key: '0420', parent: 'equipment', label: '0420 Office equipment', amount: 1800, previous: 0, isAccount: true },
    { key: 'intangible', parent: 'fixed', label: 'Intangible assets', amount: 0, previous: 0 },
    { key: 'current', parent: 'assets', label: 'Current assets', amount: 12840, previous: 13450 },
    { key: 'receivables', parent: 'current', label: 'Receivables', amount: 1190, previous: 450 },
    { key: '1400', parent: 'receivables', label: '1400 Trade receivables', amount: 1190, previous: 450, isAccount: true },
    { key: 'cash', parent: 'current', label: 'Cash at banks', amount: 11650, previous: 13000 },
    { key: '1200', parent: 'cash', label: '1200 Bank', amount: 11650, previous: 13000, isAccount: true },
    { key: 'liabilities', label: 'Equity and liabilities', amount: 14640, previous: 13450 },
    { key: 'equity', parent: 'liabilities', label: 'Equity', amount: 26000, previous: 25000 },
    { key: '0800', parent: 'equity', label: '0800 Subscribed capital', amount: 25000, previous: 25000, isAccount: true },
    { key: '0860', parent: 'equity', label: '0860 Profit carried forward', amount: 1000, previous: 0, isAccount: true },
    { key: 'payables', parent: 'liabilities', label: 'Trade payables', amount: -11360, previous: -11550 }
];

const PRICE_FORMAT: Intl.NumberFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' });

// a balance sheet with the accounts below its positions: what states an amount shows what is below it at first. The
// labels of the positions above others are bold, and the accounts read as their detail, by a template of the column.
@Component({
    selector: 'ui-balance-sheet-tree',
    template: `
        <ui-tree-table
            label="Balance sheet"
            [columns]="columns()"
            [rows]="positions"
            [rowKey]="getKey"
            [parentKey]="getParent"
            [expanded]="isExpanded"
            [rowColor]="getColor"
        />
        <ng-template #labelCell let-row let-hasChildren="hasChildren">
            <span [class.font-semibold]="hasChildren && !row.isAccount" [class.text-on-surface-variant]="row.isAccount">
                {{ row.label }}
            </span>
        </ng-template>
    `,
    imports: [TreeTableComponent]
})
class BalanceSheetTreeComponent {
    // the payables, which need a change, are drawn in the error color
    readonly flagged: InputSignal<boolean> = input(false);

    readonly positions: Position[] = POSITIONS;

    readonly labelCell: Signal<TemplateRef<TreeTableCellContext<Position>>>
        = viewChild.required<TemplateRef<TreeTableCellContext<Position>>>('labelCell');

    readonly columns: Signal<TreeTableColumn<Position>[]> = computed(() => [
        { key: 'position', label: 'Position', value: position => position.label, cell: this.labelCell() },
        { key: 'amount', label: '12/31/2026', value: position => PRICE_FORMAT.format(position.amount), align: 'end' },
        {
            key: 'previous',
            label: '12/31/2025',
            value: position => position.isAccount === true ? '' : PRICE_FORMAT.format(position.previous),
            align: 'end'
        }
    ]);

    readonly getKey: (position: Position) => string = position => position.key;

    readonly getParent: (position: Position) => string | undefined = position => position.parent;

    readonly isExpanded: (position: Position) => boolean = position => position.amount !== 0;

    readonly getColor: (position: Position) => TableRowColor | undefined = position => {
        return this.flagged() && position.key === 'payables' ? 'error' : undefined;
    };
}

const meta: Meta<TreeTableComponent<Position>> = {
    title: 'UI/Tree table',
    component: TreeTableComponent
};

export default meta;

type Story = StoryObj<TreeTableComponent<Position>>;

export const Default: Story = {
    render: () => ({ template: '<ui-balance-sheet-tree />', moduleMetadata: { imports: [BalanceSheetTreeComponent] } })
};

// a row drawn in the error color, like a position a finding is about.
export const WithColoredRow: Story = {
    render: () => ({ template: '<ui-balance-sheet-tree [flagged]="true" />', moduleMetadata: { imports: [BalanceSheetTreeComponent] } })
};