import { Component, computed, signal, Signal, TemplateRef, viewChild, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TableRowColor } from '@service-soft/ui/table';
import { describe, expect, test } from 'vitest';

import { TreeTableCellContext } from './tree-table-cell-context.model';
import { TreeTableColumn } from './tree-table-column.model';
import { TreeTableComponent } from './tree-table.component';

type Position = {
    key: string,
    parent?: string,
    label: string,
    amount: string,
    open: boolean,
    flagged?: boolean
};

const POSITIONS: Position[] = [
    { key: 'assets', label: 'Assets', amount: '1,000.00', open: true },
    { key: 'cash', parent: 'assets', label: 'Cash', amount: '1,000.00', open: false, flagged: true },
    { key: 'bank', parent: 'cash', label: '1200 Bank', amount: '1,000.00', open: false },
    { key: 'receivables', parent: 'assets', label: 'Receivables', amount: '0.00', open: false },
    { key: 'liabilities', label: 'Liabilities', amount: '0.00', open: false },
    { key: 'loans', parent: 'liabilities', label: 'Loans', amount: '0.00', open: false }
];

@Component({
    selector: 'ui-host',
    templateUrl: './tree-table.component.spec.html',
    imports: [TreeTableComponent]
})
class HostComponent {
    readonly table: Signal<TreeTableComponent<Position>> = viewChild.required<TreeTableComponent<Position>>('table');

    readonly flagged: Signal<TemplateRef<TreeTableCellContext<Position>>> = viewChild.required<TemplateRef<TreeTableCellContext<Position>>>('flagged');

    readonly withTemplate: WritableSignal<boolean> = signal(false);

    readonly columns: Signal<TreeTableColumn<Position>[]> = computed(() => [
        { key: 'label', label: 'Position', value: position => position.label, cell: this.withTemplate() ? this.flagged() : undefined },
        { key: 'amount', label: 'Amount', value: position => position.amount, align: 'end' }
    ]);

    readonly rows: WritableSignal<Position[]> = signal(POSITIONS);

    readonly rowKey: (position: Position) => string = position => position.key;

    readonly parentKey: (position: Position) => string | undefined = position => position.parent;

    readonly expanded: (position: Position) => boolean = position => position.open;

    readonly rowColor: (position: Position) => TableRowColor | undefined = position => position.flagged === true ? 'error' : undefined;

    readonly rowId: (position: Position) => string | undefined = position => position.flagged === true ? `position-${position.key}` : undefined;
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getRows(root: HTMLElement): string[][] {
    return [...root.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('th, td')].map(cell => cell.textContent.trim()));
}

function getToggle(root: HTMLElement, label: string): HTMLButtonElement | undefined {
    return [...root.querySelectorAll<HTMLButtonElement>('tbody button')].find(button => button.textContent.trim() === label);
}

async function click(fixture: ComponentFixture<HostComponent>, button: HTMLButtonElement | undefined): Promise<void> {
    button?.click();
    await fixture.whenStable();
}

describe('TreeTableComponent', () => {
    test('shows the rows below a row that is expanded at first, and only those, each indented by its depth', async () => {
        const [, root] = await render();

        expect(getRows(root)).toEqual([
            ['Assets', '1,000.00'],
            ['Cash', '1,000.00'],
            ['Receivables', '0.00'],
            ['Liabilities', '0.00']
        ]);
        const cells: HTMLElement[] = [...root.querySelectorAll<HTMLElement>('tbody th')];
        expect(cells.map(cell => cell.style.paddingInlineStart)).toEqual(['0.75rem', '2rem', '2rem', '0.75rem']);
        expect(root.querySelector('caption')?.textContent.trim()).toBe('Balance sheet');
    });

    test('shows and hides the rows below a row by its button, which says whether they show, and no other row has one', async () => {
        const [fixture, root] = await render();

        expect(getToggle(root, 'Assets')?.getAttribute('aria-expanded')).toBe('true');
        expect(getToggle(root, 'Liabilities')?.getAttribute('aria-expanded')).toBe('false');
        expect(getToggle(root, 'Receivables')).toBeUndefined();

        await click(fixture, getToggle(root, 'Liabilities'));
        await click(fixture, getToggle(root, 'Assets'));

        expect(getRows(root)).toEqual([['Assets', '1,000.00'], ['Liabilities', '0.00'], ['Loans', '0.00']]);
        expect(getToggle(root, 'Liabilities')?.getAttribute('aria-expanded')).toBe('true');
    });

    test('keeps what the user showed or hid while the rows change', async () => {
        const [fixture, root] = await render();
        await click(fixture, getToggle(root, 'Assets'));

        fixture.componentInstance.rows.set(POSITIONS.map(position => ({ ...position, amount: '5.00' })));
        await fixture.whenStable();

        expect(getRows(root)).toEqual([['Assets', '5.00'], ['Liabilities', '5.00']]);
    });

    test('reveals a row below hidden ones, with its id and its color', async () => {
        const [fixture, root] = await render();
        await click(fixture, getToggle(root, 'Assets'));

        fixture.componentInstance.table().reveal('bank');
        await fixture.whenStable();

        expect(getRows(root).map(([label]) => label)).toEqual(['Assets', 'Cash', '1200 Bank', 'Receivables', 'Liabilities']);
        const flagged: HTMLElement | null = root.querySelector('#position-cash');
        expect(flagged?.textContent).toContain('Cash');
        expect(flagged?.getAttribute('tabindex')).toBe('-1');
        expect(flagged?.classList).toContain('bg-error-tint');
        expect(root.querySelectorAll('tbody tr[tabindex]')).toHaveLength(1);
    });

    test('renders the template of a column with the row and its depth', async () => {
        const [fixture, root] = await render();

        fixture.componentInstance.withTemplate.set(true);
        await fixture.whenStable();

        expect([...root.querySelectorAll('[data-flagged]')].map(cell => cell.textContent.trim())).toEqual([
            'Assets (0)',
            'Cash (1)',
            'Receivables (1)',
            'Liabilities (0)'
        ]);
    });
});