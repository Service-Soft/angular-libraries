import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { BarChartSeries } from './bar-chart-series.model';
import { BarChartComponent } from './bar-chart.component';

const MONTHS: string[] = ['Jan', 'Feb', 'Mar'];

const SERIES: BarChartSeries[] = [
    { name: 'Revenue', values: [1500, 0, 800] },
    { name: 'Expenses', values: [100, 250, 0], color: 'rebeccapurple' }
];

@Component({
    selector: 'ui-bar-chart-host',
    template: `
        <ui-bar-chart
            label="Revenue and expenses"
            categoryLabel="Month"
            [categories]="categories()"
            [series]="series()"
            [format]="{ style: 'currency', currency: 'EUR' }"
        />
    `,
    imports: [BarChartComponent]
})
class BarChartHostComponent {
    readonly categories: WritableSignal<string[]> = signal(MONTHS);

    readonly series: WritableSignal<BarChartSeries[]> = signal(SERIES);
}

async function render(series: BarChartSeries[] = SERIES): Promise<[ComponentFixture<BarChartHostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<BarChartHostComponent> = TestBed.createComponent(BarChartHostComponent);
    fixture.componentInstance.series.set(series);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the text of each element, that of its children apart by a space, like the cells of a row.
function getTexts(root: HTMLElement, selector: string): string[] {
    return [...root.querySelectorAll(selector)].map(element => {
        // without the comments angular marks its blocks with
        return [...element.childNodes].filter(part => part.nodeType !== Node.COMMENT_NODE).map(part => part.textContent?.trim() ?? '').filter(text => text !== '').join(' ');
    });
}

describe('BarChartComponent', () => {
    test('draws a bar for every value but 0, in the color of its series', async () => {
        const [, root] = await render();
        const bars: SVGPathElement[] = [...root.querySelectorAll<SVGPathElement>('svg[role="group"] path')];
        expect(bars.filter(bar => bar.getAttribute('d') !== '')).toHaveLength(4);
        expect(bars.map(bar => bar.style.fill)).toEqual([
            'var(--color-chart-brand-1)',
            'rebeccapurple',
            'var(--color-chart-brand-1)',
            'rebeccapurple',
            'var(--color-chart-brand-1)',
            'rebeccapurple'
        ]);
    });

    test('names the series in a legend, but not a single one', async () => {
        const [, root] = await render();
        expect(getTexts(root, 'ul li')).toEqual(['Revenue', 'Expenses']);
        const [, single] = await render([SERIES[0] ?? { name: '', values: [] }]);
        expect(single.querySelector('ul')).toBeNull();
    });

    test('labels the axes with the ticks and the categories', async () => {
        const [, root] = await render();
        expect(getTexts(root, 'svg text')).toEqual(['€0', '€500', '€1,000', '€1,500', 'Jan', 'Feb', 'Mar']);
    });

    test('reads every category with its values to screen readers', async () => {
        const [, root] = await render();
        const areas: string[] = [...root.querySelectorAll('svg rect[role="img"]')].map(area => area.getAttribute('aria-label') ?? '');
        expect(areas).toEqual([
            'Jan: Revenue €1,500.00, Expenses €100.00',
            'Feb: Revenue €0.00, Expenses €250.00',
            'Mar: Revenue €800.00, Expenses €0.00'
        ]);
    });

    test('shows the tooltip of the category the focus is on, and hides it on blur', async () => {
        const [fixture, root] = await render();
        const area: SVGRectElement | null = root.querySelectorAll<SVGRectElement>('svg rect[role="img"]')[1] ?? null;
        area?.dispatchEvent(new FocusEvent('focus'));
        await fixture.whenStable();
        expect(getTexts(root, 'div[aria-hidden="true"] > span')).toEqual(['Feb', '€0.00 Revenue', '€250.00 Expenses']);
        area?.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(root.querySelector('div[aria-hidden="true"]')).toBeNull();
    });

    test('shows the values as a table', async () => {
        const [, root] = await render();
        expect(getTexts(root, 'table caption')).toEqual(['Revenue and expenses']);
        expect(getTexts(root, 'table thead th')).toEqual(['Month', 'Revenue', 'Expenses']);
        expect(getTexts(root, 'table tbody tr')).toEqual(['Jan €1,500.00 €100.00', 'Feb €0.00 €250.00', 'Mar €800.00 €0.00']);
    });

    test('throws in development for a series with another number of values than there are categories', async () => {
        await expect(render([{ name: 'Revenue', values: [1, 2] }])).rejects.toThrow('The series "Revenue" has 2 values for 3 categories.');
    });
});