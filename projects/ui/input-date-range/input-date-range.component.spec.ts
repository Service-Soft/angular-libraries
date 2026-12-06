import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InputValidation, provideInputConfig } from '@service-soft/ui/input';
import { InputDateUtilities } from '@service-soft/ui/input-date';
import { InputTimeUtilities } from '@service-soft/ui/input-time';
import { describe, expect, test } from 'vitest';

import { InputDateRangeDuration } from './input-date-range-duration.model';
import { InputDateRangeTimes } from './input-date-range-times.type';
import { InputDateRangeComponent } from './input-date-range.component';
import { InputDateRange } from './input-date-range.model';
import { InputDateRangeUtilities } from './input-date-range.utilities';

@Component({
    selector: 'ui-range-host',
    template: `<ui-input-date-range label="Holiday" hint="Arrival and departure" startLabel="Arrival" endLabel="Departure" name="holiday"
        [min]="min" [max]="max" [minDuration]="minDuration()" [maxDuration]="maxDuration()" [dayValidation]="validateDay"
        [(value)]="range" />`,
    imports: [InputDateRangeComponent]
})
class RangeHostComponent {
    readonly min: Date = new Date(2026, 10, 2);
    readonly max: Date = new Date(2027, 1, 28);
    readonly minDuration: WritableSignal<InputDateRangeDuration | undefined> = signal({ days: 2 });
    readonly maxDuration: WritableSignal<InputDateRangeDuration | undefined> = signal({ days: 7 });
    readonly range: WritableSignal<InputDateRange> = signal({ start: new Date(2026, 10, 12), end: new Date(2026, 10, 15) });
    // the 15th of November 2026 is a Sunday, the day the house is cleaned
    readonly validateDay: InputValidation<Date> = day => day.getDay() === 0 ? 'Not on Sundays.' : undefined;
}

@Component({
    selector: 'ui-rental-host',
    template: `<ui-input-date-range label="Rental" startLabel="Pick-up" endLabel="Return" [required]="false" [times]="openingHours"
        [maxDuration]="{ hours: 48 }" [showValidationError]="true" [(value)]="rental" />`,
    imports: [InputDateRangeComponent]
})
class RentalHostComponent {
    readonly rental: WritableSignal<InputDateRange> = signal({ start: undefined, end: undefined });
    // shorter on Saturdays, closed on Sundays
    readonly openingHours: InputDateRangeTimes = day => {
        switch (day.getDay()) {
            case 0: {
                return [];
            }
            case 6: {
                return InputTimeUtilities.resolveTimes('09:00', '12:00', 60);
            }
            default: {
                return InputTimeUtilities.resolveTimes('08:00', '18:00', 30);
            }
        }
    };
}

async function render<T>(component: new () => T): Promise<[ComponentFixture<T>, HTMLElement]> {
    const fixture: ComponentFixture<T> = TestBed.createComponent(component);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the texts of the start and the end, in the one box
function getInputs(root: HTMLElement): [HTMLInputElement, HTMLInputElement] {
    const [start, end] = Array.from(root.querySelectorAll<HTMLInputElement>('input'));
    if (start == undefined || end == undefined) {
        throw new Error('The inputs did not render.');
    }
    return [start, end];
}

async function type(fixture: ComponentFixture<unknown>, input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
}

// like typing the last character of a text, which the browser sends as an InputEvent of an insert
async function typeLast(fixture: ComponentFixture<unknown>, input: HTMLInputElement, text: string): Promise<void> {
    input.focus();
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: text.slice(-1) }));
    await fixture.whenStable();
}

async function press(fixture: ComponentFixture<unknown>, input: HTMLInputElement, key: string, caret: number): Promise<KeyboardEvent> {
    input.focus();
    input.setSelectionRange(caret, caret);
    const event: KeyboardEvent = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    await fixture.whenStable();
    return event;
}

// what screen readers read as the name of an element, from the ids it is labelled by
function findName(root: HTMLElement, element: HTMLElement): string {
    const ids: string[] = element.getAttribute('aria-labelledby')?.split(' ') ?? [];
    return ids.map(id => root.querySelector(`#${id}`)?.textContent?.replace('*', '').trim()).join(' ');
}

function findError(root: HTMLElement, input: HTMLInputElement): string | undefined {
    const ids: string[] = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map(id => root.querySelector(`#${id}`)?.textContent?.trim()).join(' ') || undefined;
}

// jsdom has no popovers: the test setup marks an open one, and the toggle event the browser sends when the button opens
// it is sent by hand, after the click on the button.
async function openCalendar(fixture: ComponentFixture<unknown>, root: HTMLElement): Promise<HTMLElement | null> {
    const calendar: HTMLElement | null = root.querySelector('[popover][id$="-calendar"]');
    root.querySelector<HTMLButtonElement>('button[popovertarget$="-calendar"]')?.click();
    calendar?.showPopover();
    calendar?.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
    await fixture.whenStable();
    return calendar;
}

function findDay(root: HTMLElement, label: string): HTMLElement {
    const day: HTMLElement | undefined = root.querySelector<HTMLElement>(`[role="gridcell"][aria-label="${label}"]`) ?? undefined;
    if (day == undefined) {
        throw new Error(`The calendar shows no ${label}.`);
    }
    return day;
}

function findTimes(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('[role="option"]'));
}

function findTime(root: HTMLElement, text: string): HTMLElement {
    const time: HTMLElement | undefined = findTimes(root).find(option => option.textContent?.trim().replace(/\s/, ' ') === text);
    if (time == undefined) {
        throw new Error(`The calendar offers no ${text}.`);
    }
    return time;
}

function getAnnouncement(root: HTMLElement): string | undefined {
    return root.querySelector('p[aria-live]')?.textContent?.trim();
}

async function click(fixture: ComponentFixture<unknown>, element: HTMLElement): Promise<void> {
    element.click();
    await fixture.whenStable();
}

describe('InputDateRangeComponent', () => {
    test('binds the range two-way, its sides as the texts of one box in the language of the app, each named by the range and its side', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        const [start, end] = getInputs(root);
        expect(start.value).toBe('11/12/2026');
        expect(end.value).toBe('11/15/2026');
        expect(start.parentElement).toBe(end.parentElement);
        expect(root.querySelector('label')?.getAttribute('for')).toBe(start.id);
        expect(findName(root, start)).toBe('Holiday Arrival');
        expect(findName(root, end)).toBe('Holiday Departure');
        expect([start.name, end.name]).toEqual(['holiday-start', 'holiday-end']);
        expect(start.required && end.required).toBe(true);
        expect([start.placeholder, end.placeholder]).toEqual(['MM/DD/YYYY', 'MM/DD/YYYY']);

        await type(fixture, end, '11/18/2026');
        expect(fixture.componentInstance.range()).toEqual({ start: new Date(2026, 10, 12), end: new Date(2026, 10, 18) });

        fixture.componentInstance.range.set({ start: new Date(2026, 11, 1), end: undefined });
        await fixture.whenStable();
        expect([start.value, end.value]).toEqual(['12/01/2026', '']);
    });

    test('moves on to the end once the start is typed in full, and between the sides by the keys at their edges', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        const [start, end] = getInputs(root);

        // a day that could still go on, like the first digit of the 15th, stays
        await typeLast(fixture, start, '11/1/2026');
        expect(document.activeElement).toBe(start);
        await typeLast(fixture, start, '11/16/2026');
        expect(document.activeElement).toBe(end);
        expect(end.selectionStart).toBe(0);

        const back: KeyboardEvent = await press(fixture, end, 'Backspace', 0);
        expect(back.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(start);
        expect(start.selectionStart).toBe(start.value.length);
        // inside of a text the keys move the caret as always
        expect((await press(fixture, end, 'ArrowLeft', 2)).defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(end);
        await press(fixture, end, 'ArrowLeft', 0);
        expect(document.activeElement).toBe(start);
        await press(fixture, start, 'ArrowRight', start.value.length);
        expect(document.activeElement).toBe(end);
    });

    test('checks that the texts are dates, the range is complete and in order, within min and max', async () => {
        TestBed.configureTestingModule({ providers: [provideInputConfig({ errorMessages: { rangeIncomplete: 'Beides wählen.' } })] });
        const [fixture, root] = await render(RangeHostComponent);
        const [start, end] = getInputs(root);
        fixture.componentInstance.minDuration.set(undefined);
        fixture.componentInstance.maxDuration.set(undefined);

        await type(fixture, end, '11/1');
        end.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.range().end).toBeUndefined();
        expect(start.validity.customError).toBe(true);
        expect(findError(root, start)).toBe('The value can\'t be read.');
        expect(end.getAttribute('aria-invalid')).toBe('true');

        await type(fixture, end, '');
        expect(findError(root, start)).toBe('Beides wählen.');
        await type(fixture, end, '11/10/2026');
        expect(findError(root, start)).toBe('The end is before the start.');
        await type(fixture, start, '11/1/2026');
        expect(findError(root, start)).toBe('The value is too small.');
        await type(fixture, start, '2/1/2027');
        await type(fixture, end, '3/1/2027');
        expect(findError(root, start)).toBe('The value is too large.');

        await type(fixture, start, '11/16/2026');
        await type(fixture, end, '11/20/2026');
        expect(start.checkValidity()).toBe(true);
        expect(findError(root, start)).toBe('Arrival and departure');
    });

    test('checks the days of both sides and the duration in days', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        const [start, end] = getInputs(root);
        start.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        await fixture.whenStable();
        expect(findError(root, start)).toBe('Not on Sundays.');

        await type(fixture, end, '11/13/2026');
        expect(findError(root, start)).toBe('The period is too short.');
        await type(fixture, end, '11/20/2026');
        expect(findError(root, start)).toBe('The period is too long.');
        await type(fixture, end, '11/19/2026');
        expect(start.checkValidity()).toBe(true);
    });

    test('doesn\'t show an error before focus left the whole range', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        const [start, end] = getInputs(root);
        await type(fixture, end, '');

        start.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: end }));
        await fixture.whenStable();
        expect(start.getAttribute('aria-invalid')).toBeNull();
        end.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        await fixture.whenStable();
        expect(start.getAttribute('aria-invalid')).toBe('true');
    });

    test('chooses the start and then the end in one calendar, which shows the range', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        // a complete range, so the calendar opens at its month and chooses the start
        fixture.componentInstance.range.set({ start: new Date(2026, 10, 3), end: new Date(2026, 10, 6) });
        await fixture.whenStable();
        expect(Array.from(root.querySelectorAll('button[popovertarget$="-calendar"]'), button => button.getAttribute('aria-label'))).toEqual(['Choose the dates']);

        const calendar: HTMLElement | null = await openCalendar(fixture, root);
        expect(getAnnouncement(root)).toBe('Arrival');
        // the end before the new start goes
        await click(fixture, findDay(root, 'Monday, November 16, 2026'));
        expect(fixture.componentInstance.range()).toEqual({ start: new Date(2026, 10, 16), end: undefined });
        expect(calendar?.hasAttribute('data-popover-open')).toBe(true);
        expect(getAnnouncement(root)).toBe('Departure');

        // too short and too long for the end, and Sundays for either side. The start stays chosen, not disabled, and
        // choosing it again keeps it the start, as a range of one day is too short.
        expect(findDay(root, 'Monday, November 16, 2026').getAttribute('aria-disabled')).toBe('false');
        await click(fixture, findDay(root, 'Monday, November 16, 2026'));
        expect(fixture.componentInstance.range()).toEqual({ start: new Date(2026, 10, 16), end: undefined });
        expect(calendar?.hasAttribute('data-popover-open')).toBe(true);
        expect(findDay(root, 'Tuesday, November 17, 2026').getAttribute('aria-disabled')).toBe('true');
        expect(findDay(root, 'Wednesday, November 18, 2026').getAttribute('aria-disabled')).toBe('false');
        expect(findDay(root, 'Monday, November 23, 2026').getAttribute('aria-disabled')).toBe('false');
        expect(findDay(root, 'Tuesday, November 24, 2026').getAttribute('aria-disabled')).toBe('true');
        expect(findDay(root, 'Sunday, November 22, 2026').getAttribute('aria-disabled')).toBe('true');
        expect(findDay(root, 'Friday, November 13, 2026').getAttribute('aria-disabled')).toBe('false');

        await click(fixture, findDay(root, 'Friday, November 20, 2026'));
        expect(fixture.componentInstance.range()).toEqual({ start: new Date(2026, 10, 16), end: new Date(2026, 10, 20) });
        expect(getInputs(root).map(input => input.value)).toEqual(['11/16/2026', '11/20/2026']);
        expect(calendar?.hasAttribute('data-popover-open')).toBe(false);
    });

    test('marks both sides as chosen and the days between them, and starts again with a day before the start', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        fixture.componentInstance.range.set({ start: new Date(2026, 10, 16), end: new Date(2026, 10, 19) });
        await fixture.whenStable();

        await openCalendar(fixture, root);
        expect(Array.from(root.querySelectorAll('[role="gridcell"][aria-selected="true"]'), cell => cell.getAttribute('aria-label')))
            .toEqual(['Monday, November 16, 2026', 'Thursday, November 19, 2026']);
        // one band connects them, half of it at the start and the end, behind the circles of the days
        const band: (label: string) => string[] = label => [...findDay(root, label).querySelector('span')?.classList ?? []];
        expect(band('Monday, November 16, 2026')).toEqual(expect.arrayContaining(['bg-linear-to-r', 'to-primary-tint']));
        expect(band('Tuesday, November 17, 2026')).toContain('bg-primary-tint');
        expect(band('Wednesday, November 18, 2026')).toContain('bg-primary-tint');
        expect(band('Thursday, November 19, 2026')).toEqual(expect.arrayContaining(['bg-linear-to-l', 'to-primary-tint']));
        expect(band('Friday, November 20, 2026').filter(name => name.includes('primary-tint'))).toEqual([]);

        await click(fixture, findDay(root, 'Friday, November 13, 2026'));
        // the end is after the new start, so it stays, and the calendar closes
        expect(fixture.componentInstance.range()).toEqual({ start: new Date(2026, 10, 13), end: new Date(2026, 10, 19) });
        expect(root.querySelector('[id$="-calendar"]')?.hasAttribute('data-popover-open')).toBe(false);
    });

    test('chooses the end of a range that has only a start', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        fixture.componentInstance.range.set({ start: new Date(2026, 10, 16), end: undefined });
        await fixture.whenStable();

        await openCalendar(fixture, root);
        expect(getAnnouncement(root)).toBe('Departure');
    });

    test('keeps the chosen start selected when it is chosen as the end as well', async () => {
        const [fixture, root] = await render(RangeHostComponent);
        fixture.componentInstance.range.set({ start: new Date(2026, 10, 3), end: new Date(2026, 10, 6) });
        fixture.componentInstance.minDuration.set(undefined);
        await fixture.whenStable();

        await openCalendar(fixture, root);
        await click(fixture, findDay(root, 'Monday, November 16, 2026'));
        // the grid deselects a selected cell that is chosen again
        await click(fixture, findDay(root, 'Monday, November 16, 2026'));
        await fixture.whenStable();
        expect(fixture.componentInstance.range()).toEqual({ start: new Date(2026, 10, 16), end: new Date(2026, 10, 16) });
        expect(findDay(root, 'Monday, November 16, 2026').getAttribute('aria-selected')).toBe('true');
    });

    test('takes a day and a time for each side, a day alone at the first time of the day, and checks them', async () => {
        const [fixture, root] = await render(RentalHostComponent);
        const [start, end] = getInputs(root);
        expect(start.placeholder).toMatch(/^MM\/DD\/YYYY, hh:mm\sAM\/PM$/);

        // the 13th of November 2026 is a Friday, the 14th a Saturday. A day alone stays as it was typed until the input
        // is left.
        await type(fixture, start, '11/13/2026');
        expect(fixture.componentInstance.rental().start).toEqual(new Date(2026, 10, 13, 8, 0));
        expect(start.value).toBe('11/13/2026');
        start.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
        expect(start.value).toMatch(/^11\/13\/2026, 08:00\sAM$/);
        expect(findError(root, start)).toBe('Choose the start and the end.');

        await type(fixture, start, '11/13/2026 5:30 pm');
        await type(fixture, end, '11/14/2026');
        expect(fixture.componentInstance.rental()).toEqual({ start: new Date(2026, 10, 13, 17, 30), end: new Date(2026, 10, 14, 9, 0) });
        expect(start.checkValidity()).toBe(true);

        // a Monday keeps the time of the end, which it offers as well
        await type(fixture, end, '11/16/2026');
        expect(fixture.componentInstance.rental().end).toEqual(new Date(2026, 10, 16, 9, 0));
        expect(findError(root, start)).toBe('The period is too long.');

        // a time the day doesn't offer is kept, and shows its error
        fixture.componentInstance.rental.set({ start: new Date(2026, 10, 13, 7, 0), end: new Date(2026, 10, 14, 9, 0) });
        await fixture.whenStable();
        expect(start.value).toMatch(/^11\/13\/2026, 07:00\sAM$/);
        expect(findError(root, start)).toBe('This time isn\'t available.');
    });

    test('chooses the day and then the time of each side in the calendar, from the times of the day', async () => {
        const [fixture, root] = await render(RentalHostComponent);
        // a complete range, so the calendar opens at its month and chooses the start
        fixture.componentInstance.rental.set({ start: new Date(2026, 10, 2, 9, 0), end: new Date(2026, 10, 3, 9, 0) });
        await fixture.whenStable();
        const calendar: HTMLElement | null = await openCalendar(fixture, root);
        expect(findTimes(root)).toEqual([]);

        // a new day keeps the time of the side
        await click(fixture, findDay(root, 'Friday, November 13, 2026'));
        expect(fixture.componentInstance.rental()).toEqual({ start: new Date(2026, 10, 13, 9, 0), end: undefined });
        expect(getAnnouncement(root)).toBe('Choose a time, Pick-up');
        expect(findTimes(root)).toHaveLength(21);
        expect(document.activeElement).toBe(findTime(root, '9:00 AM'));

        await click(fixture, findTime(root, '5:30 PM'));
        expect(fixture.componentInstance.rental().start).toEqual(new Date(2026, 10, 13, 17, 30));
        expect(getAnnouncement(root)).toBe('Return');
        expect(findTimes(root)).toEqual([]);
        expect(calendar?.contains(document.activeElement)).toBe(true);

        await click(fixture, findDay(root, 'Saturday, November 14, 2026'));
        expect(getAnnouncement(root)).toBe('Choose a time, Return');
        expect(findTimes(root).map(option => option.textContent?.trim().replace(/\s/, ' '))).toEqual(['9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM']);
        await click(fixture, findTime(root, '11:00 AM'));
        expect(fixture.componentInstance.rental()).toEqual({ start: new Date(2026, 10, 13, 17, 30), end: new Date(2026, 10, 14, 11, 0) });
        expect(calendar?.hasAttribute('data-popover-open')).toBe(false);
        expect(getInputs(root)[1].value).toMatch(/^11\/14\/2026, 11:00\sAM$/);
    });

    test('doesn\'t offer the days without times in the calendar', async () => {
        const [fixture, root] = await render(RentalHostComponent);
        fixture.componentInstance.rental.set({ start: new Date(2026, 10, 13, 9, 0), end: undefined });
        await fixture.whenStable();

        await openCalendar(fixture, root);
        expect(findDay(root, 'Sunday, November 15, 2026').getAttribute('aria-disabled')).toBe('true');
        await click(fixture, findDay(root, 'Monday, November 16, 2026'));
        expect(fixture.componentInstance.rental().end).toEqual(new Date(2026, 10, 16, 8, 0));
    });
});

describe('InputDateRangeUtilities', () => {
    test('resolves the times of a day, the same every day or the ones of it', () => {
        expect(InputDateRangeUtilities.resolveTimesOfDay(['09:00'], new Date(2026, 10, 15))).toEqual(['09:00']);
        expect(InputDateRangeUtilities.resolveTimesOfDay(day => day.getDay() === 0 ? [] : ['09:00'], new Date(2026, 10, 15))).toEqual([]);
    });

    test('compares a range with a duration in days by its days, and in hours by its moments', () => {
        const start: Date = new Date(2026, 10, 12, 18, 0);
        const end: Date = new Date(2026, 10, 15, 9, 0);
        expect(InputDateRangeUtilities.resolveDurationDifference(start, end, { days: 3 })).toBe(0);
        expect(InputDateRangeUtilities.resolveDurationDifference(start, end, { days: 4 })).toBe(-1);
        expect(InputDateRangeUtilities.resolveDurationDifference(start, end, { hours: 60 })).toBe(3);
        expect(InputDateRangeUtilities.resolveMoment(new Date(2026, 10, 12, 23, 59), '09:30')).toEqual(new Date(2026, 10, 12, 9, 30));
    });

    test('counts days across a change of the clocks as whole days', () => {
        // the clocks change at the end of March and October in Europe, and in March and November in the US
        expect(InputDateUtilities.resolveDaysBetween(new Date(2026, 2, 1), new Date(2026, 3, 1))).toBe(31);
        expect(InputDateUtilities.resolveDaysBetween(new Date(2026, 9, 1), new Date(2026, 10, 30))).toBe(60);
        expect(InputDateUtilities.resolveDayStart(new Date(2026, 9, 31, 22), 1)).toEqual(new Date(2026, 10, 1));
    });
});