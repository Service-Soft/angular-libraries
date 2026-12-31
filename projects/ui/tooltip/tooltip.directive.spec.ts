// the tooltips of icon-only buttons and of an element of its own, in a page with a button that has text as well.
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { faShareNodes } from '@fortawesome/free-solid-svg-icons/faShareNodes';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, MockInstance, onTestFinished, test, vi } from 'vitest';

import { TooltipDirective } from './tooltip.directive';

@Component({
    selector: 'ui-host',
    templateUrl: './tooltip.directive.spec.html',
    imports: [ButtonComponent, IconComponent, TooltipDirective]
})
class HostComponent {
    readonly label: WritableSignal<string> = signal('Delete');

    protected readonly trash: IconDefinition = faTrashCan;

    protected readonly share: IconDefinition = faShareNodes;
}

// the tooltip next to an element, and whether it shows.
function findTooltip(element: Element): HTMLElement | undefined {
    const next: Element | null = element.nextElementSibling;
    return next instanceof HTMLElement && next.hasAttribute('popover') ? next : undefined;
}

function isShown(element: Element): boolean {
    return findTooltip(element)?.hasAttribute('data-popover-open') ?? false;
}

function point(element: Element, type: 'pointerenter' | 'pointerleave'): void {
    element.dispatchEvent(new Event(type));
}

describe('TooltipDirective', () => {
    let fixture: ComponentFixture<HostComponent>;
    let root: HTMLElement;
    let iconButton: HTMLButtonElement;

    beforeEach(async () => {
        onTestFinished(PopoverTestingUtilities.addPopovers());
        fixture = TestBed.createComponent(HostComponent);
        await fixture.whenStable();
        // the delays of the tooltip, once the page is there
        vi.useFakeTimers();
        root = fixture.nativeElement as HTMLElement;
        iconButton = root.querySelector('button') as HTMLButtonElement;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('shows the aria-label of an icon-only button once the pointer rested on it, as it is then', () => {
        point(iconButton, 'pointerenter');
        vi.advanceTimersByTime(399);
        expect(isShown(iconButton)).toBe(false);
        vi.advanceTimersByTime(1);
        expect(isShown(iconButton)).toBe(true);
        expect(findTooltip(iconButton)?.textContent).toBe('Delete');
        // screen readers read the name already
        expect(findTooltip(iconButton)?.getAttribute('aria-hidden')).toBe('true');

        point(iconButton, 'pointerleave');
        vi.advanceTimersByTime(150);
        expect(isShown(iconButton)).toBe(false);

        fixture.componentInstance.label.set('Delete the draft EO-2026-04');
        TestBed.tick();
        point(iconButton, 'pointerenter');
        vi.advanceTimersByTime(400);
        expect(findTooltip(iconButton)?.textContent).toBe('Delete the draft EO-2026-04');
    });

    test('shows nothing for a button with text of its own', () => {
        const textButton: HTMLButtonElement = root.querySelectorAll('button')[1];
        // nor waits for one with the delays of the tooltip, which every button with text would do otherwise. Angular
        // schedules its render after each event with timers of its own.
        const setTimeoutSpy: MockInstance<typeof setTimeout> = vi.spyOn(globalThis, 'setTimeout');
        point(textButton, 'pointerenter');
        point(textButton, 'pointerleave');
        expect(setTimeoutSpy.mock.calls.map(([, delay]) => delay)).not.toContain(400);
        expect(setTimeoutSpy.mock.calls.map(([, delay]) => delay)).not.toContain(150);
        setTimeoutSpy.mockRestore();
        vi.advanceTimersByTime(400);

        expect(findTooltip(textButton)).toBeUndefined();
    });

    test('stays while the pointer moves onto it, and closes on escape', () => {
        point(iconButton, 'pointerenter');
        vi.advanceTimersByTime(400);
        const tooltip: HTMLElement | undefined = findTooltip(iconButton);

        point(iconButton, 'pointerleave');
        vi.advanceTimersByTime(100);
        if (tooltip != undefined) {
            point(tooltip, 'pointerenter');
        }
        vi.advanceTimersByTime(1000);
        expect(isShown(iconButton)).toBe(true);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(isShown(iconButton)).toBe(false);
    });

    // jsdom matches no :focus-visible, so showing it on keyboard focus is in the story Focused, in a browser
    test('shows the text aria-labelledby names, and nothing when a click focuses the element', () => {
        const link: HTMLAnchorElement = root.querySelector('a') as HTMLAnchorElement;
        link.focus();
        expect(isShown(link)).toBe(false);

        point(link, 'pointerenter');
        vi.advanceTimersByTime(400);
        expect(findTooltip(link)?.textContent).toBe('Share the link');
        link.blur();
        expect(isShown(link)).toBe(false);
    });

    test('takes its tooltip with it when it goes', () => {
        point(iconButton, 'pointerenter');
        vi.advanceTimersByTime(400);
        expect(findTooltip(iconButton)).toBeDefined();

        fixture.destroy();
        expect(document.querySelector('[id^="ui-tooltip-"]')).toBeNull();
    });
});