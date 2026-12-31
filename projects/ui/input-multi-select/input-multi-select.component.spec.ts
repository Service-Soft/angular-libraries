import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InputOption } from '@service-soft/ui/input';
import { describe, expect, test } from 'vitest';

import { InputMultiSelectComponent } from './input-multi-select.component';

/**
 * A status of the options, an object like the rows of an api.
 */
type Status = {
    /**
     * Its code.
     */
    code: string
};

const OPEN: Status = { code: 'open' };
const RUNNING: Status = { code: 'running' };
const DONE: Status = { code: 'done' };
const ARCHIVED: Status = { code: 'archived' };

const STATUSES: InputOption<Status>[] = [
    { label: 'Open', value: OPEN },
    { label: 'Running', value: RUNNING },
    { label: 'Done', value: DONE },
    { label: 'Archived', value: ARCHIVED, disabled: true }
];

@Component({
    selector: 'ui-two-way-host',
    template: `
        <ui-input-multi-select label="Status" hint="The tasks to show" placeholder="Any status" name="status" [options]="statuses"
            [(value)]="chosen" />
    `,
    imports: [InputMultiSelectComponent]
})
class TwoWayHostComponent {
    readonly statuses: InputOption<Status>[] = STATUSES;
    readonly chosen: WritableSignal<Status[]> = signal([DONE]);
}

@Component({
    selector: 'ui-optional-host',
    template: '<ui-input-multi-select label="Status" [required]="false" [options]="statuses" [(value)]="chosen" />',
    imports: [InputMultiSelectComponent]
})
class OptionalHostComponent {
    readonly statuses: InputOption<Status>[] = STATUSES;
    readonly chosen: WritableSignal<Status[]> = signal([]);
}

@Component({
    selector: 'ui-read-only-host',
    template: '<ui-input-multi-select label="Status" readonly [options]="statuses" [(value)]="chosen" />',
    imports: [InputMultiSelectComponent]
})
class ReadOnlyHostComponent {
    readonly statuses: InputOption<Status>[] = STATUSES;
    readonly chosen: WritableSignal<Status[]> = signal([OPEN]);
}

@Component({
    selector: 'ui-searchable-host',
    template: '<ui-input-multi-select label="Status" searchable [options]="statuses" [(value)]="chosen" />',
    imports: [InputMultiSelectComponent]
})
class SearchableHostComponent {
    readonly statuses: InputOption<Status>[] = STATUSES;
    readonly chosen: WritableSignal<Status[]> = signal([DONE]);
}

async function render<T>(component: new () => T): Promise<[ComponentFixture<T>, HTMLElement]> {
    const fixture: ComponentFixture<T> = TestBed.createComponent(component);
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getElement<E extends Element>(root: HTMLElement, selector: string): E {
    const element: E | undefined = root.querySelector<E>(selector) ?? undefined;
    if (element == undefined) {
        throw new Error(`${selector} did not render.`);
    }
    return element;
}

function getCombobox(root: HTMLElement): HTMLElement {
    return getElement(root, '[role="combobox"]');
}

function getSelect(root: HTMLElement): HTMLSelectElement {
    return getElement(root, 'select');
}

function findOptions(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('[role="option"]')];
}

async function clickOption(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    findOptions(root).find(option => option.textContent?.trim() === label)
        ?.click();
    await fixture.whenStable();
}

describe('InputMultiSelectComponent', () => {
    test('toggles the options the user clicks, in the order of the options, and stays open', async () => {
        const [fixture, root] = await render(TwoWayHostComponent);
        const combobox: HTMLElement = getCombobox(root);
        expect(combobox.textContent?.trim()).toBe('Done');

        combobox.click();
        await fixture.whenStable();
        expect(findOptions(root).map(option => option.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false']);
        expect(findOptions(root)[3]?.getAttribute('aria-disabled')).toBe('true');

        await clickOption(fixture, root, 'Open');
        expect(fixture.componentInstance.chosen()).toEqual([OPEN, DONE]);
        expect(combobox.textContent?.trim()).toBe('Open, Done');
        expect(combobox.getAttribute('aria-expanded')).toBe('true');

        await clickOption(fixture, root, 'Done');
        expect(fixture.componentInstance.chosen()).toEqual([OPEN]);
        expect([...getSelect(root).selectedOptions].map(option => option.textContent?.trim())).toEqual(['Open']);
    });

    test('is a combobox labelled by its label and described by its hint, with a native multiple select underneath', async () => {
        const [fixture, root] = await render(TwoWayHostComponent);
        const combobox: HTMLElement = getCombobox(root);
        const select: HTMLSelectElement = getSelect(root);
        const label: HTMLLabelElement = getElement(root, 'label');

        expect(combobox.getAttribute('aria-labelledby')).toBe(label.id);
        expect(combobox.getAttribute('aria-required')).toBe('true');
        expect(root.querySelector(`#${combobox.getAttribute('aria-describedby') ?? ''}`)?.textContent?.trim()).toBe('The tasks to show');
        expect(label.htmlFor).toBe(select.id);
        expect(select.multiple).toBe(true);
        expect(select.name).toBe('status');
        select.focus();
        expect(document.activeElement).toBe(combobox);

        // what the browser autofills
        select.options[0].selected = true;
        select.options[1].selected = true;
        select.options[2].selected = false;
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.chosen()).toEqual([OPEN, RUNNING]);
    });

    test('shows the placeholder while nothing is chosen, which only a required one refuses', async () => {
        const [fixture, root] = await render(OptionalHostComponent);
        expect(getCombobox(root).textContent?.trim()).toBe('');
        expect(getSelect(root).checkValidity()).toBe(true);

        const [requiredFixture, requiredRoot] = await render(TwoWayHostComponent);
        requiredFixture.componentInstance.chosen.set([]);
        await requiredFixture.whenStable();
        expect(getCombobox(requiredRoot).textContent?.trim()).toBe('Any status');
        expect(getSelect(requiredRoot).checkValidity()).toBe(false);
        await fixture.whenStable();
    });

    test('keeps its value while read only, and can\'t be opened', async () => {
        const [fixture, root] = await render(ReadOnlyHostComponent);
        const combobox: HTMLElement = getCombobox(root);
        combobox.click();
        await fixture.whenStable();
        expect(combobox.getAttribute('aria-expanded')).toBe('false');
        expect([...getSelect(root).options].map(option => option.disabled)).toEqual([false, true, true, true]);
        expect(fixture.componentInstance.chosen()).toEqual([OPEN]);
    });

    test('searches the options of a searchable one, keeps the chosen ones the search hides, and shows them all once left', async () => {
        const [fixture, root] = await render(SearchableHostComponent);
        const combobox: HTMLInputElement = getElement(root, 'input[role="combobox"]');
        expect(combobox.value).toBe('Done');

        combobox.click();
        await fixture.whenStable();
        combobox.value = 'n';
        combobox.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        expect(findOptions(root).map(option => option.textContent.trim())).toEqual(['Open', 'Running', 'Done']);
        combobox.value = 'open';
        combobox.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        await clickOption(fixture, root, 'Open');
        // in the order of the options, with Done, which the search hid
        expect(fixture.componentInstance.chosen()).toEqual([OPEN, DONE]);
        expect(combobox.value).toBe('open');

        combobox.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
        expect(combobox.value).toBe('Open, Done');
    });
});