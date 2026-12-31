import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { OpeningHoursDay } from './opening-hours-day.model';
import { OpeningHoursTodayComponent } from './opening-hours-today.component';

// split hours from Monday to Thursday, the morning on Friday, closed on the weekend.
const SPLIT_HOURS: OpeningHoursDay['ranges'] = [{ opens: '08:00', closes: '12:00' }, { opens: '14:00', closes: '18:00' }];
const WEEK: OpeningHoursDay[] = [
    { weekday: 1, ranges: SPLIT_HOURS },
    { weekday: 2, ranges: SPLIT_HOURS },
    { weekday: 3, ranges: SPLIT_HOURS },
    { weekday: 4, ranges: SPLIT_HOURS },
    { weekday: 5, ranges: [{ opens: '08:00', closes: '13:00' }] }
];

@Component({
    selector: 'ui-opening-hours-today-host',
    template: '<ui-opening-hours-today timeZone="Europe/Berlin" [week]="week" />',
    imports: [OpeningHoursTodayComponent]
})
class OpeningHoursTodayHostComponent {
    readonly week: OpeningHoursDay[] = WEEK;
}

async function render(): Promise<HTMLElement> {
    const fixture: ComponentFixture<OpeningHoursTodayHostComponent> = TestBed.createComponent(OpeningHoursTodayHostComponent);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
}

// what screen readers read, without what is hidden from them, with the text only they get. Intl separates the time
// from AM and PM by a narrow no-break space.
function readAloud(element: Element): string {
    const clone: Element = element.cloneNode(true) as Element;
    clone.querySelectorAll('[aria-hidden="true"]').forEach(hidden => hidden.remove());
    return clone.textContent.replaceAll(/\s+/g, ' ').trim();
}

// what sighted users see, without what only screen readers get.
function readVisible(element: Element): string {
    const clone: Element = element.cloneNode(true) as Element;
    clone.querySelectorAll('.sr-only').forEach(hidden => hidden.remove());
    return clone.textContent.replaceAll(/\s+/g, ' ').trim();
}

describe('OpeningHoursTodayComponent', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test('says whether it is open now and the times of today, in the time zone of the business', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        // Monday, 10:00 in Berlin
        vi.setSystemTime(new Date('2026-11-16T09:00:00Z'));
        const root: HTMLElement = await render();
        const today: Element = root.querySelector('ui-opening-hours-today') ?? root;

        expect(readVisible(today)).toBe('Open now · Today 8:00 AM – 12:00 PM, 2:00 PM – 6:00 PM');
        expect(readAloud(today)).toBe('Open now , Today 8:00 AM to 12:00 PM, 2:00 PM to 6:00 PM');
        expect(today.querySelector('.bg-success')).not.toBeNull();
        expect([...today.querySelectorAll('time')].map(time => time.getAttribute('datetime'))).toEqual(['08:00', '12:00', '14:00', '18:00']);
    });

    test('is closed now between the times of today, and closed today on a day without them', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        // Friday, 13:30 in Berlin, after the morning
        vi.setSystemTime(new Date('2026-11-20T12:30:00Z'));
        const afternoon: Element = await render();
        expect(readVisible(afternoon)).toBe('Closed now · Today 8:00 AM – 1:00 PM');
        expect(afternoon.querySelector('.bg-outline')).not.toBeNull();

        // Sunday, 11:00 in Berlin
        vi.setSystemTime(new Date('2026-11-22T10:00:00Z'));
        expect(readVisible(await render())).toBe('Closed now · Today Closed');
    });

    test('is empty on the server, which pages built ahead of time come from', async () => {
        // the flag angular's server rendering sets, under which nothing runs after a render
        const server: { ngServerMode?: boolean } = globalThis;
        server.ngServerMode = true;
        try {
            const root: HTMLElement = await render();

            expect(root.querySelector('ui-opening-hours-today')?.textContent.trim()).toBe('');
        }
        finally {
            delete server.ngServerMode;
        }
    });
});