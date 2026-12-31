import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InputOption, InputValidation, provideInputConfig } from '@service-soft/ui/input';
import { describe, expect, test } from 'vitest';

import { InputSelectComponent } from './input-select.component';

/**
 * A country of the options, an object like the rows of an api.
 */
type Country = {
    /**
     * Its code.
     */
    code: string
};

const GERMANY: Country = { code: 'DE' };
const FRANCE: Country = { code: 'FR' };
const SPAIN: Country = { code: 'ES' };

const COUNTRIES: InputOption<Country>[] = [
    { label: 'Germany', value: GERMANY },
    { label: 'France', value: FRANCE },
    { label: 'Spain', value: SPAIN, disabled: true }
];

@Component({
    selector: 'ui-two-way-host',
    template: '<ui-input-select label="Country" hint="Where you live" placeholder="Choose a country" [options]="countries" [(value)]="country" />',
    imports: [InputSelectComponent]
})
class TwoWayHostComponent {
    readonly countries: InputOption<Country>[] = COUNTRIES;
    readonly country: WritableSignal<Country | undefined> = signal(FRANCE);
}

@Component({
    selector: 'ui-optional-host',
    template: `
        <ui-input-select label="Country" name="country" placeholder="None" [required]="false" [options]="countries" [(value)]="country" />
    `,
    imports: [InputSelectComponent]
})
class OptionalHostComponent {
    readonly countries: InputOption<Country>[] = COUNTRIES;
    readonly country: WritableSignal<Country | undefined> = signal(undefined);
}

// yes or no: always a value, without being required.
@Component({
    selector: 'ui-not-clearable-host',
    template: '<ui-input-select label="Paid" [required]="false" [clearable]="false" [options]="answers" [(value)]="paid" />',
    imports: [InputSelectComponent]
})
class NotClearableHostComponent {
    readonly answers: InputOption<boolean>[] = [{ label: 'Yes', value: true }, { label: 'No', value: false }];
    readonly paid: WritableSignal<boolean | undefined> = signal(false);
}

@Component({
    selector: 'ui-read-only-host',
    template: '<ui-input-select label="Country" readonly [options]="countries" [(value)]="country" />',
    imports: [InputSelectComponent]
})
class ReadOnlyHostComponent {
    readonly countries: InputOption<Country>[] = COUNTRIES;
    readonly country: WritableSignal<Country | undefined> = signal(GERMANY);
}

@Component({
    selector: 'ui-custom-validation-host',
    template: '<ui-input-select label="Country" [options]="countries" [customValidation]="validateShipping" [(value)]="country" />',
    imports: [InputSelectComponent]
})
class CustomValidationHostComponent {
    readonly countries: InputOption<Country>[] = COUNTRIES;
    readonly country: WritableSignal<Country | undefined> = signal(GERMANY);
    readonly validateShipping: InputValidation<Country | undefined> = value => value === FRANCE ? 'We don\'t ship there yet.' : undefined;
}

// a long list, whose options a backend could load by the text.
@Component({
    selector: 'ui-searchable-host',
    template: '<ui-input-select label="Country" searchable [options]="countries" [(value)]="country" [(query)]="query" />',
    imports: [InputSelectComponent]
})
class SearchableHostComponent {
    readonly countries: InputOption<Country>[] = [...COUNTRIES, { label: 'Georgia', value: { code: 'GE' } }];
    readonly country: WritableSignal<Country | undefined> = signal(FRANCE);
    readonly query: WritableSignal<string> = signal('');
}

// a select of what the user may add to.
@Component({
    selector: 'ui-action-host',
    template: `
        <ui-input-select
            label="Country"
            searchable
            [options]="countries()"
            [action]="{ label: 'Add a country' }"
            [(value)]="country"
            (actionChosen)="added = added + 1"
        />
    `,
    imports: [InputSelectComponent]
})
class ActionHostComponent {
    readonly countries: WritableSignal<InputOption<Country>[]> = signal(COUNTRIES);
    readonly country: WritableSignal<Country | undefined> = signal(FRANCE);
    added: number = 0;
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

async function chooseInList(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    getCombobox(root).click();
    await fixture.whenStable();
    findOptions(root).find(option => option.textContent?.trim() === label)
        ?.click();
    await fixture.whenStable();
}

async function type(fixture: ComponentFixture<unknown>, input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
}

function findDescription(root: HTMLElement, element: HTMLElement): string | undefined {
    const ids: string[] = element.getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map(id => root.querySelector(`#${id}`)?.textContent?.trim()).join(' ') || undefined;
}

@Component({
    selector: 'ui-described-host',
    template: '<ui-input-select label="Plan" searchable [options]="options" [(value)]="plan" />',
    imports: [InputSelectComponent]
})
class DescribedHostComponent {
    readonly options: InputOption<string>[] = [
        { label: 'Basic', value: 'basic', description: 'One user, for trying it out' },
        { label: 'Team', value: 'team' }
    ];
    readonly plan: WritableSignal<string | undefined> = signal(undefined);
}

describe('InputSelectComponent', () => {
    test('shows the description of an option in the list, and only its label once it is chosen', async () => {
        const [fixture, root] = await render(DescribedHostComponent);
        getCombobox(root).click();
        await fixture.whenStable();
        const texts: string[][] = findOptions(root).map(option => [...option.querySelectorAll('span')].map(({ textContent }) => textContent.trim()));
        expect(texts.filter(({ length }) => length > 0)).toEqual([['Basic', 'One user, for trying it out'], ['Team']]);
        findOptions(root).find(option => option.textContent.includes('Basic'))?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.plan()).toBe('basic');
        expect(getElement<HTMLInputElement>(root, 'input[role="combobox"]').value).toBe('Basic');
    });

    test('binds the value two-way, by the identity of the values of its options', async () => {
        const [fixture, root] = await render(TwoWayHostComponent);
        const combobox: HTMLElement = getCombobox(root);
        expect(combobox.textContent?.trim()).toBe('France');

        await chooseInList(fixture, root, 'Germany');
        expect(fixture.componentInstance.country()).toBe(GERMANY);
        expect(combobox.textContent?.trim()).toBe('Germany');
        expect(combobox.getAttribute('aria-expanded')).toBe('false');

        fixture.componentInstance.country.set(FRANCE);
        await fixture.whenStable();
        expect(combobox.textContent?.trim()).toBe('France');
        expect(getSelect(root).selectedOptions[0]?.textContent?.trim()).toBe('France');

        // a value that is no option shows the placeholder
        fixture.componentInstance.country.set({ code: 'DE' });
        await fixture.whenStable();
        expect(combobox.textContent?.trim()).toBe('Choose a country');
        expect(getSelect(root).selectedIndex).toBe(0);
    });

    test('is a combobox labelled by its label and described by its hint, that opens the options on click', async () => {
        const [fixture, root] = await render(TwoWayHostComponent);
        const combobox: HTMLElement = getCombobox(root);
        const label: HTMLLabelElement = getElement(root, 'label');

        expect(combobox.getAttribute('aria-labelledby')).toBe(label.id);
        expect(combobox.getAttribute('aria-required')).toBe('true');
        expect(combobox.getAttribute('aria-expanded')).toBe('false');
        expect(findDescription(root, combobox)).toBe('Where you live');
        expect(findOptions(root)).toEqual([]);

        combobox.click();
        await fixture.whenStable();
        expect(combobox.getAttribute('aria-expanded')).toBe('true');
        // a required select has no empty option to go back to
        expect(findOptions(root).map(option => option.textContent?.trim())).toEqual(['Germany', 'France', 'Spain']);
        expect(findOptions(root).map(option => option.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
        expect(findOptions(root)[2]?.getAttribute('aria-disabled')).toBe('true');
    });

    test('hands focus from the native select, which the label and a form focus, on to the combobox', async () => {
        const [, root] = await render(TwoWayHostComponent);
        const select: HTMLSelectElement = getSelect(root);

        expect(getElement<HTMLLabelElement>(root, 'label').htmlFor).toBe(select.id);
        expect(select.getAttribute('aria-hidden')).toBe('true');
        select.focus();
        expect(document.activeElement).toBe(getCombobox(root));
    });

    test('takes the option the browser autofills into the native select', async () => {
        const [fixture, root] = await render(TwoWayHostComponent);
        const select: HTMLSelectElement = getSelect(root);

        select.selectedIndex = 1;
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.country()).toBe(GERMANY);
    });

    test('can be emptied again with the placeholder when it is optional, and is valid empty', async () => {
        const [fixture, root] = await render(OptionalHostComponent);
        const select: HTMLSelectElement = getSelect(root);
        expect(select.name).toBe('country');
        expect(select.checkValidity()).toBe(true);

        await chooseInList(fixture, root, 'France');
        expect(fixture.componentInstance.country()).toBe(FRANCE);
        expect(select.value).toBe('1');

        await chooseInList(fixture, root, 'None');
        expect(fixture.componentInstance.country()).toBeUndefined();
        expect(select.value).toBe('');
    });

    test('has no empty option when it isn\'t clearable, though it is optional', async () => {
        const [fixture, root] = await render(NotClearableHostComponent);
        expect(getCombobox(root).getAttribute('aria-required')).toBe('false');

        getCombobox(root).click();
        await fixture.whenStable();
        expect(findOptions(root).map(option => option.textContent?.trim())).toEqual(['Yes', 'No']);
    });

    test('shows that a value is missing once the user left it, and instead of the popup of the browser', async () => {
        TestBed.configureTestingModule({ providers: [provideInputConfig({ errorMessages: { valueMissing: 'Pflichtfeld.' } })] });
        const [fixture, root] = await render(TwoWayHostComponent);
        fixture.componentInstance.country.set(undefined);
        await fixture.whenStable();
        const select: HTMLSelectElement = getSelect(root);
        const combobox: HTMLElement = getCombobox(root);
        expect(select.checkValidity()).toBe(false);
        expect(combobox.hasAttribute('aria-invalid')).toBe(false);

        const invalid: Event = new Event('invalid', { cancelable: true });
        select.dispatchEvent(invalid);
        await fixture.whenStable();
        expect(invalid.defaultPrevented).toBe(true);
        expect(combobox.getAttribute('aria-invalid')).toBe('true');
        expect(findDescription(root, combobox)).toBe('Pflichtfeld.');
    });

    test('keeps the space of an error once one showed, but not for a value that was never missing', async () => {
        TestBed.configureTestingModule({ providers: [provideInputConfig({ errorMessages: { valueMissing: 'Pflichtfeld.' } })] });
        const [fixture, root] = await render(TwoWayHostComponent);
        fixture.componentInstance.country.set(undefined);
        await fixture.whenStable();

        await chooseInList(fixture, root, 'Germany');
        expect(root.textContent).not.toContain('Pflichtfeld.');

        fixture.componentInstance.country.set(undefined);
        await fixture.whenStable();
        expect(findDescription(root, getCombobox(root))).toBe('Pflichtfeld.');
        await chooseInList(fixture, root, 'Germany');
        expect(findDescription(root, getCombobox(root))).toBe('Where you live');
        expect(root.querySelector('p.invisible')?.textContent).toBe('Pflichtfeld.');
    });

    test('keeps its value while read only, and can still be focused and submitted', async () => {
        const [fixture, root] = await render(ReadOnlyHostComponent);
        const select: HTMLSelectElement = getSelect(root);
        const combobox: HTMLElement = getCombobox(root);

        combobox.click();
        await fixture.whenStable();
        expect(combobox.getAttribute('aria-expanded')).toBe('false');
        expect(combobox.getAttribute('aria-readonly')).toBe('true');
        expect(combobox.tabIndex).toBe(0);
        expect(select.disabled).toBe(false);
        expect([...select.options].map(option => option.disabled)).toEqual([true, false, true, true]);
        expect([...combobox.classList]).toContain('bg-surface-container');
    });

    test('validates with customValidation and makes the native select invalid', async () => {
        const [fixture, root] = await render(CustomValidationHostComponent);
        const select: HTMLSelectElement = getSelect(root);
        expect(select.checkValidity()).toBe(true);
        expect([...getCombobox(root).classList]).toContain('bg-surface');

        await chooseInList(fixture, root, 'France');
        expect(select.validity.customError).toBe(true);
        expect(findDescription(root, getCombobox(root))).toBe('We don\'t ship there yet.');
    });

    test('searches the options of a searchable one by what the user types, and shows the chosen one again', async () => {
        const [fixture, root] = await render(SearchableHostComponent);
        const combobox: HTMLInputElement = getElement(root, 'input[role="combobox"]');
        expect(combobox.value).toBe('France');

        combobox.click();
        await fixture.whenStable();
        expect(findOptions(root).map(option => option.textContent.trim())).toEqual(['Germany', 'France', 'Spain', 'Georgia']);
        await type(fixture, combobox, ' ge');
        // by the labels, ignoring case
        expect(findOptions(root).map(option => option.textContent.trim())).toEqual(['Germany', 'Georgia']);
        expect(fixture.componentInstance.query()).toBe(' ge');

        findOptions(root).find(option => option.textContent.trim() === 'Germany')
            ?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.country()).toBe(GERMANY);
        expect(combobox.value).toBe('Germany');
        expect(fixture.componentInstance.query()).toBe('');
    });

    test('closes the list of a searchable one for a text no option contains, and shows the chosen one once left', async () => {
        const [fixture, root] = await render(SearchableHostComponent);
        const combobox: HTMLInputElement = getElement(root, 'input[role="combobox"]');

        await type(fixture, combobox, 'Italy');
        expect(combobox.getAttribute('aria-expanded')).toBe('false');
        combobox.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
        expect(combobox.value).toBe('France');
        expect(fixture.componentInstance.country()).toBe(FRANCE);
    });

    test('keeps its action below the options while the user searches, and leaves the value when they choose it', async () => {
        const [fixture, root] = await render(ActionHostComponent);
        const combobox: HTMLInputElement = getElement(root, 'input[role="combobox"]');
        const getLabels: () => string[] = () => findOptions(root).map(option => option.textContent.trim());

        combobox.click();
        await fixture.whenStable();
        expect(getLabels()).toEqual(['Germany', 'France', 'Spain', 'Add a country']);
        await type(fixture, combobox, 'ger');
        expect(getLabels()).toEqual(['Germany', 'Add a country']);
        // also for a text no option contains
        await type(fixture, combobox, 'Italy');
        expect(combobox.getAttribute('aria-expanded')).toBe('true');
        expect(getLabels()).toEqual(['Add a country']);

        findOptions(root).at(-1)
            ?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.added).toBe(1);
        expect(fixture.componentInstance.country()).toBe(FRANCE);
        expect([combobox.value, combobox.getAttribute('aria-expanded')]).toEqual(['France', 'false']);

        // again, by the keyboard
        await type(fixture, combobox, 'Italy');
        for (const key of ['ArrowDown', 'Enter']) {
            combobox.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            await fixture.whenStable();
        }
        expect(fixture.componentInstance.added).toBe(2);
        expect(fixture.componentInstance.country()).toBe(FRANCE);
    });

    test('opens for its action while it has no options yet', async () => {
        const [fixture, root] = await render(ActionHostComponent);
        fixture.componentInstance.countries.set([]);
        await chooseInList(fixture, root, 'Add a country');
        expect(fixture.componentInstance.added).toBe(1);
        expect(fixture.componentInstance.country()).toBe(FRANCE);
    });

    test('is searchable for every select of provideInputConfig', async () => {
        TestBed.configureTestingModule({ providers: [provideInputConfig({ searchable: true })] });
        const [, root] = await render(TwoWayHostComponent);
        expect(getCombobox(root).tagName).toBe('INPUT');
    });
});