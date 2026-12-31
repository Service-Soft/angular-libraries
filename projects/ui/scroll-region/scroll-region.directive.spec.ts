import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ScrollRegionDirective } from './scroll-region.directive';

@Component({
    selector: 'ui-scroll-region-host',
    template: '<div class="overflow-x-auto" uiScrollRegion="Orders"><table><tr><td>A</td></tr></table></div>',
    imports: [ScrollRegionDirective]
})
class ScrollRegionHostComponent {}

// jsdom has no layout, so the widths of the box and of its content are the boundary a test sets, and it has no
// ResizeObserver, which the test calls back when a width changed.
let contentWidth: number;

let removeResizeObservers: () => void;

async function render(): Promise<[ComponentFixture<ScrollRegionHostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<ScrollRegionHostComponent> = TestBed.createComponent(ScrollRegionHostComponent);
    await fixture.whenStable();
    return [fixture, (fixture.nativeElement as HTMLElement).querySelector('div') as HTMLElement];
}

describe('ScrollRegionDirective', () => {
    beforeEach(() => {
        contentWidth = 300;
        removeResizeObservers = ResizeObserverTestingUtilities.addResizeObservers();
        vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => contentWidth);
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 300);
    });

    afterEach(() => {
        removeResizeObservers();
        vi.restoreAllMocks();
    });

    test('is a plain box while its content fits', async () => {
        const [, box] = await render();

        expect(box.hasAttribute('tabindex')).toBe(false);
        expect(box.hasAttribute('role')).toBe(false);
        expect(box.hasAttribute('aria-label')).toBe(false);
    });

    test('takes the focus and is a named region once its content is wider, and is plain again when it fits', async () => {
        const [fixture, box] = await render();

        contentWidth = 500;
        ResizeObserverTestingUtilities.resize();
        await fixture.whenStable();
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Orders');

        contentWidth = 300;
        ResizeObserverTestingUtilities.resize();
        await fixture.whenStable();
        expect(box.hasAttribute('tabindex')).toBe(false);
    });

    test('takes the focus once its content is taller, like a panel lower than what is in it', async () => {
        const [fixture, box] = await render();

        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => 800);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => 400);
        ResizeObserverTestingUtilities.resize();
        await fixture.whenStable();
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
    });
});