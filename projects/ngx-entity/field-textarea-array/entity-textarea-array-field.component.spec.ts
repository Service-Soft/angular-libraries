import { Component, inject, Injector, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { FormComponent } from '@service-soft/ui/form';
import { FormTestingUtilities } from 'testing/form';
import { describe, expect, test } from 'vitest';
import { PERSONAL_DATA_PLACEHOLDERS_KEY, ValidationProblem } from 'zibri-contract';

class Letter {
    @Property.array({ displayName: 'Paragraphs', items: { type: 'string', displayStyle: 'textarea', regex: /^[^<>]*$/ } })
    paragraphs!: string[];

    @Property.array({ displayName: 'Greetings', required: true, items: { type: 'string', displayStyle: 'textarea' } })
    greetings!: string[];
}

@Component({
    selector: 'ngx-host',
    template: `
        <ui-form (submit)="submits.set(submits() + 1)">
            <ngx-entity-form [entity]="entity" [readonly]="readonly()" [problems]="problems()" [(value)]="value" /><button type="submit">Save</button>
        </ui-form>`,
    imports: [FormComponent, EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Letter> = Letter;
    readonly value: WritableSignal<Partial<Letter>> = signal(EntityUtilities.resolveDefaults(Letter, inject(Injector)));
    readonly readonly: WritableSignal<boolean> = signal(false);
    readonly problems: WritableSignal<ValidationProblem[]> = signal([]);
    readonly submits: WritableSignal<number> = signal(0);
}

async function render(value?: Partial<Letter>): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    if (value != undefined) {
        fixture.componentInstance.value.set(value);
    }
    // the fields load their components first.
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getTextarea(root: HTMLElement, label: string): HTMLTextAreaElement {
    const textarea: HTMLTextAreaElement | undefined = FormTestingUtilities.findLabelledTextarea(root, label);
    if (textarea == undefined) {
        throw new Error(`No field labelled "${label}".`);
    }
    return textarea;
}

function getButton(root: HTMLElement, name: string): HTMLButtonElement {
    const button: HTMLButtonElement | undefined = [...root.querySelectorAll('button')]
        .find(candidate => (candidate.getAttribute('aria-label') ?? candidate.textContent.trim()) === name);
    if (button == undefined) {
        throw new Error(`No button "${name}".`);
    }
    return button;
}

async function type(fixture: ComponentFixture<HostComponent>, textarea: HTMLTextAreaElement, text: string): Promise<void> {
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    textarea.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
}

function findError(textarea: HTMLTextAreaElement): string | undefined {
    return document.getElementById(textarea.getAttribute('aria-describedby') ?? '')?.textContent?.trim();
}

// the texts of the badges drawn behind a textarea.
function findBadges(textarea: HTMLTextAreaElement): string[] {
    const layer: Element | null | undefined = textarea.closest('ui-input-textarea')?.querySelector('ui-input-text-badges');
    return [...layer?.querySelectorAll('span[class]:not([class=""])') ?? []].map(badge => badge.textContent);
}

describe('EntityTextareaArrayFieldComponent', () => {
    test('adds an item as a field of several lines, focused, and takes what is typed into it', async () => {
        const [fixture, root] = await render();
        expect(fixture.componentInstance.value().paragraphs).toEqual([]);

        getButton(root, 'Add').click();
        await fixture.whenStable();
        const first: HTMLTextAreaElement = getTextarea(root, 'Paragraphs 1');
        expect(document.activeElement).toBe(first);

        await type(fixture, first, 'Dear Ada,\nthank you.');
        expect(fixture.componentInstance.value().paragraphs).toEqual(['Dear Ada,\nthank you.']);
    });

    test('moves an item by alt and the arrow keys on its handle, and by its menu, with the focus following it', async () => {
        const [fixture, root] = await render({ paragraphs: ['first', 'second', 'third'], greetings: ['Hello'] });

        const handle: HTMLButtonElement = getButton(root, 'Move Paragraphs 1');
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, cancelable: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.value().paragraphs).toEqual(['second', 'first', 'third']);
        expect(document.activeElement).toBe(getButton(root, 'Move Paragraphs 2'));
        expect(getTextarea(root, 'Paragraphs 2').value).toBe('first');

        const last: HTMLButtonElement = getButton(root, 'Move Paragraphs 3');
        const menu: HTMLElement | null = root.querySelector(`#${last.getAttribute('popovertarget') ?? ''}`);
        const items: HTMLButtonElement[] = [...menu?.querySelectorAll('button') ?? []];
        expect(items.map(item => [item.textContent.trim(), item.disabled])).toEqual([['Move up', false], ['Move down', true]]);
        last.focus();
        items[0]?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value().paragraphs).toEqual(['second', 'third', 'first']);
        expect(document.activeElement).toBe(getButton(root, 'Move Paragraphs 2'));
    });

    test('removes an item, but not the last one of a required array, which always shows a field', async () => {
        const [fixture, root] = await render({ paragraphs: ['first', 'second'], greetings: [] });

        getButton(root, 'Remove Paragraphs 1').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value().paragraphs).toEqual(['second']);

        const greeting: HTMLTextAreaElement = getTextarea(root, 'Greetings 1');
        expect(() => getButton(root, 'Remove Greetings 1')).toThrow();
        await type(fixture, greeting, '');
        expect(greeting.validity.valueMissing).toBe(true);
    });

    test('shows the placeholders of personal data in each item as badges, which move with their item', async () => {
        // how zibri answers a letter to someone who may not read personal data, which the form keeps as it changes.
        const answered: Partial<Letter> = Object.assign(new Letter(), {
            paragraphs: ['Dear pseudonym-3f2a9c41d07e,', 'thanks for the call.', 'We reach you at [redacted].'],
            greetings: ['Regards'],
            [PERSONAL_DATA_PLACEHOLDERS_KEY]: {
                'paragraphs.0': [{ start: 5, length: 22, kind: 'pseudonym' }],
                'paragraphs.2': [{ start: 16, length: 10, kind: 'redacted' }]
            }
        });
        const [fixture, root] = await render(answered);
        const badges: () => string[][] = () => [1, 2, 3].map(position => findBadges(getTextarea(root, `Paragraphs ${position}`)));
        expect(badges()).toEqual([['pseudonym-3f2a9c41d07e'], [], ['[redacted]']]);

        await type(fixture, getTextarea(root, 'Paragraphs 1'), 'Dear pseudonym-3f2a9c41d07e, hello');
        getButton(root, 'Move Paragraphs 3').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, cancelable: true }));
        await fixture.whenStable();
        expect(badges()).toEqual([['pseudonym-3f2a9c41d07e'], ['[redacted]'], []]);

        getButton(root, 'Remove Paragraphs 1').click();
        await fixture.whenStable();
        getButton(root, 'Add').click();
        await fixture.whenStable();
        expect(badges()).toEqual([['[redacted]'], [], []]);
    });
    test('shows the error of an item twice in the array, and of an item breaking the pattern', async () => {
        const [fixture, root] = await render({ paragraphs: ['same', ''], greetings: ['Hello'] });

        const second: HTMLTextAreaElement = getTextarea(root, 'Paragraphs 2');
        await type(fixture, second, 'same');
        expect(findError(second)).toBe('This is in the list already.');

        await type(fixture, second, '<b>');
        expect(findError(second)).toBe('The value has the wrong format.');
    });

    test('shows the label of the array once, marked when it is required, above fields named with their position', async () => {
        const [, root] = await render({ paragraphs: ['first', 'second'], greetings: ['Hello'] });
        const groups: HTMLFieldSetElement[] = [...root.querySelectorAll<HTMLFieldSetElement>('ngx-entity-textarea-array-field fieldset')];
        const shown: (string | undefined)[] = groups.map(group => group.querySelector('p[aria-hidden="true"]')?.firstChild?.textContent?.trim());
        const marked: boolean[] = groups.map(group => group.querySelector('p[aria-hidden="true"] .text-error:not(.hidden)') != undefined);

        expect(groups.map(group => group.querySelector('legend')?.textContent.trim())).toEqual(['Paragraphs', 'Greetings']);
        expect(shown).toEqual(['Paragraphs', 'Greetings']);
        expect(marked).toEqual([false, true]);
        // named for screen readers only, and not marked: they mark whether the array is required
        const labels: HTMLLabelElement[] = [...groups[0]?.querySelectorAll('label') ?? []];
        expect(labels.map(label => [label.textContent.trim(), label.classList.contains('sr-only')])).toEqual([
            ['Paragraphs 1 *', true],
            ['Paragraphs 2 *', true]
        ]);
        expect(getTextarea(root, 'Paragraphs 2').value).toBe('second');
    });

    test('says that a read-only array without an item has none, and offers no buttons', async () => {
        const [fixture, root] = await render({ paragraphs: [], greetings: ['Hello'] });
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        const group: Element | null | undefined = root.querySelector('legend')?.parentElement;

        expect(group?.querySelector('ui-empty-state')?.textContent.trim()).toBe('Nothing found.');
        expect(group?.querySelectorAll('button').length).toBe(0);
        expect(getTextarea(root, 'Greetings 1').readOnly).toBe(true);
    });

    test('shows the problem of the server below the fields, also of an array without an item, until the value changes', async () => {
        const [fixture, root] = await render({ paragraphs: [], greetings: ['Hello'] });
        fixture.componentInstance.problems.set([{ key: 'paragraphs', code: 'invalid', message: 'A letter needs a paragraph.' }]);
        await fixture.whenStable();
        const add: HTMLButtonElement = getButton(root, 'Add');
        const error: string | undefined = document.getElementById(add.getAttribute('aria-describedby') ?? '')?.textContent.trim();
        expect(error).toBe('A letter needs a paragraph.');

        // the value the server refused isn't sent again
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(document.activeElement).toBe(add);

        add.click();
        await fixture.whenStable();
        await type(fixture, getTextarea(root, 'Paragraphs 1'), 'Dear Ada,');
        expect(add.hasAttribute('aria-describedby')).toBe(false);
        expect(findError(getTextarea(root, 'Paragraphs 1'))).toBeUndefined();
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(1);
    });

    test('refuses textarea items with a list to choose from, as they are typed in', () => {
        expect(() => {
            class Invalid {
                @Property.array({ displayName: 'Tags', items: { type: 'string', displayStyle: 'textarea', options: ['a'] } })
                tags!: string[];
            }
            return Invalid;
        }).toThrow('Items with displayStyle \'textarea\' are typed in and take no options.');
    });
});