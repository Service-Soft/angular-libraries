import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { provideCountBadgeConfig } from './count-badge-config.provider';
import { CountBadgePlacement } from './count-badge-placement.type';
import { CountBadgeComponent } from './count-badge.component';

@Component({
    selector: 'ui-count-badge-host',
    template: `
        <a href="/approvals">Approvals <ui-count-badge [count]="count()" [label]="count() + ' pending approvals'" [placement]="placement()" /></a>
    `,
    imports: [CountBadgeComponent]
})
class CountBadgeHostComponent {
    readonly count: InputSignal<number> = input(3);
    readonly placement: InputSignal<CountBadgePlacement> = input<CountBadgePlacement>('inline');
}

async function render(count: number, placement?: CountBadgePlacement): Promise<HTMLElement> {
    const fixture: ComponentFixture<CountBadgeHostComponent> = TestBed.createComponent(CountBadgeHostComponent);
    fixture.componentRef.setInput('count', count);
    if (placement != undefined) {
        fixture.componentRef.setInput('placement', placement);
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
}

// the number as it is drawn.
function findNumber(root: HTMLElement): HTMLElement | null {
    return root.querySelector('ui-count-badge [aria-hidden="true"]');
}

// what screen readers read of the link: its text without what is hidden from them.
function getAccessibleText(root: HTMLElement): string {
    const copy: Element = root.querySelector('a')?.cloneNode(true) as Element;
    copy.querySelectorAll('[aria-hidden="true"]').forEach(hidden => hidden.remove());
    return copy.textContent.replaceAll(/\s+/g, ' ').trim();
}

describe('CountBadgeComponent', () => {
    test('shows the count, which screen readers read as its label', async () => {
        const root: HTMLElement = await render(3);

        expect(findNumber(root)?.textContent).toBe('3');
        expect(getAccessibleText(root)).toBe('Approvals 3 pending approvals');
        expect([...findNumber(root)?.classList ?? []]).toEqual(expect.arrayContaining(['bg-error', 'text-on-error', 'border-transparent']));
    });

    test('shows nothing at 0, for screen readers neither', async () => {
        const root: HTMLElement = await render(0);

        expect(findNumber(root)).toBeNull();
        expect(getAccessibleText(root)).toBe('Approvals');
    });

    test('caps a count above max, while screen readers still read the label with the whole count', async () => {
        const root: HTMLElement = await render(120);

        expect(findNumber(root)?.textContent).toBe('99+');
        expect(getAccessibleText(root)).toBe('Approvals 120 pending approvals');
    });

    test('shows on the corner of its content with placement corner', async () => {
        const root: HTMLElement = await render(3, 'corner');

        expect([...findNumber(root)?.classList ?? []]).toEqual(expect.arrayContaining(['absolute', 'start-full', '-top-2']));
        expect([...root.querySelector('ui-count-badge')?.classList ?? []]).toContain('relative');
    });

    test('takes its defaults from the config', async () => {
        TestBed.configureTestingModule({ providers: [provideCountBadgeConfig({ max: 9, color: 'primary' })] });
        const root: HTMLElement = await render(12);

        expect(findNumber(root)?.textContent).toBe('9+');
        expect([...findNumber(root)?.classList ?? []]).toEqual(expect.arrayContaining(['bg-primary', 'text-on-primary']));
    });
});