// the DialogService renders the dialogs into the body, so the tests find them there.
import { Component, inject, Injector, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { FormComponent } from '@service-soft/ui/form';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

class Position {
    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.number({ displayName: 'Amount', default: 1 })
    amount!: number;
}

class Invoice {
    @Property.array({ displayName: 'Positions', required: true, items: { type: 'object', cls: () => Position } })
    positions!: Position[];

    @Property.array({ displayName: 'Extras', items: { type: 'object', cls: () => Position, addLabel: 'Add extra', addTitle: 'New extra' } })
    extras!: Position[];

    @Property.array({
        displayName: 'Contacts',
        required: false,
        items: {
            type: 'oneOf',
            addLabel: 'Add contact',
            shapeLabels: { email: 'Email', phone: 'Phone' },
            shapes: { email: { type: 'string', format: 'email' }, phone: { type: 'string', default: '+49' } }
        }
    })
    contacts?: OneOf<{ email: string, phone: string }>[];

    @Property.array({
        displayName: 'Discounts',
        maxItems: 1,
        items: { type: 'object', cls: () => Position, addLabel: 'Add discount' },
        summary: invoice => [{ label: 'Discounted', value: String((invoice.discounts ?? []).reduce((sum, discount) => sum + discount.amount, 0)) }]
    })
    discounts!: Position[];
}

type OneOf<S> = { [K in keyof S]: { shape: K, value: S[K] } }[keyof S];

@Component({
    selector: 'ngx-host',
    template: `
        <ui-form (submit)="submits.set(submits() + 1)">
            <ngx-entity-form [entity]="entity" [(value)]="value" /><button type="submit">Save</button>
        </ui-form>
    `,
    imports: [FormComponent, EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Invoice> = Invoice;
    readonly value: WritableSignal<Partial<Invoice>> = signal(EntityUtilities.resolveDefaults(Invoice, inject(Injector)));
    readonly submits: WritableSignal<number> = signal(0);
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    // the fields load their components first.
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findButton(root: ParentNode, name: string): HTMLButtonElement {
    const button: HTMLButtonElement | undefined = [...root.querySelectorAll('button')]
        .find(candidate => (candidate.getAttribute('aria-label') ?? candidate.textContent.trim()) === name);
    if (button == undefined) {
        throw new Error(`No button named "${name}".`);
    }
    return button;
}

// the dialog loads the fields of its form first.
async function findInDialog<E extends Element>(
    fixture: ComponentFixture<HostComponent>,
    label: string,
    find: (dialog: HTMLDialogElement, label: string) => E | undefined
): Promise<E> {
    return await vi.waitFor(async () => {
        await fixture.whenStable();
        const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        const element: E | undefined = dialog == undefined ? undefined : find(dialog, label);
        if (element == undefined) {
            throw new Error(`Nothing labelled "${label}" in a dialog.`);
        }
        return element;
    });
}

async function findDialogInput(fixture: ComponentFixture<HostComponent>, label: string): Promise<HTMLInputElement> {
    return await findInDialog(fixture, label, (dialog, text) => FormTestingUtilities.findLabelledInput(dialog, text));
}

async function choose(fixture: ComponentFixture<HostComponent>, label: string, option: string): Promise<void> {
    const select: HTMLSelectElement = await findInDialog(fixture, label, (dialog, text) => FormTestingUtilities.findLabelledSelect(dialog, text));
    const index: number = [...select.options].findIndex(candidate => candidate.textContent.trim() === option);
    select.value = select.options[index]?.value ?? '';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
}

async function type(fixture: ComponentFixture<HostComponent>, input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
}

async function save(fixture: ComponentFixture<HostComponent>): Promise<void> {
    document.querySelector<HTMLFormElement>('dialog[open] form')?.requestSubmit();
    // the dialog closes, then the field takes the item.
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
}

describe('EntityObjectArrayFieldComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        document.querySelectorAll('dialog').forEach(dialog => dialog.remove());
    });

    test('adds an item in a dialog with the fields and defaults of its class, and edits it in place', async () => {
        const [fixture, root] = await render();

        findButton(root, 'Add').click();
        expect(document.querySelector('dialog[open] h2')?.textContent?.trim()).toBe('Add to Positions');
        await type(fixture, await findDialogInput(fixture, 'Title'), 'Design');
        expect((await findDialogInput(fixture, 'Amount')).value).toBe('1');
        await save(fixture);
        expect(fixture.componentInstance.value().positions).toEqual([{ title: 'Design', amount: 1 }]);
        expect(root.querySelector('tbody')?.textContent).toContain('Design');

        findButton(root, 'Edit Design').click();
        const title: HTMLInputElement = await findDialogInput(fixture, 'Title');
        expect(title.value).toBe('Design');
        await type(fixture, title, 'Design and build');
        await save(fixture);
        expect(fixture.componentInstance.value().positions).toEqual([{ title: 'Design and build', amount: 1 }]);

        findButton(root, 'Remove Design and build').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value().positions).toEqual([]);
    });

    test('adds no item beyond the most the array may have, and shows its summary below the table', async () => {
        const [fixture, root] = await render();
        expect(root.querySelector('ui-data-list')?.textContent).toContain('Discounted');

        findButton(root, 'Add discount').click();
        await type(fixture, await findDialogInput(fixture, 'Title'), 'Loyalty');
        await save(fixture);
        expect(fixture.componentInstance.value().discounts).toEqual([{ title: 'Loyalty', amount: 1 }]);
        expect(() => findButton(root, 'Add discount')).toThrow();
        expect(root.querySelector('ui-data-list')?.textContent).toContain('1');

        // too many from elsewhere, like the server, aren't submitted
        fixture.componentInstance.value.update(value => ({ ...value, discounts: [{ title: 'Loyalty', amount: 1 }, { title: 'Bulk', amount: 2 }] }));
        await fixture.whenStable();
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(root.textContent).toContain('This takes at most 1 entries.');
    });

    test('names its button and dialog as the items say, and doesn\'t submit while an item is in it twice', async () => {
        const [fixture, root] = await render();
        findButton(root, 'Add extra').click();
        expect(document.querySelector('dialog[open] h2')?.textContent?.trim()).toBe('New extra');
        await type(fixture, await findDialogInput(fixture, 'Title'), 'Travel');
        await save(fixture);

        fixture.componentInstance.value.update(value => ({ ...value, positions: [{ title: 'Design', amount: 1 }, { title: 'Design', amount: 1 }] }));
        await fixture.whenStable();
        expect(root.textContent).toContain('This is in the list already.');
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(fixture.componentInstance.value().extras).toEqual([{ title: 'Travel', amount: 1 }]);
    });

    test('adds a oneOf item by its shape, with the defaults of that shape, and shows its shape and value', async () => {
        const [fixture, root] = await render();

        findButton(root, 'Add contact').click();
        await choose(fixture, 'Kind', 'Phone');
        const phone: HTMLInputElement = await findDialogInput(fixture, 'Phone');
        expect(phone.value).toBe('+49');
        await type(fixture, phone, '+4930');
        await save(fixture);
        expect(fixture.componentInstance.value().contacts).toEqual([{ shape: 'phone', value: '+4930' }]);
        const table: HTMLTableElement | undefined = root.querySelectorAll('table')[2];
        expect([...table?.querySelectorAll('th') ?? []].map(header => header.textContent.trim()).slice(0, 2)).toEqual(['Kind', 'Value']);
        expect(table?.querySelector('tbody')?.textContent).toContain('Phone');
        expect(table?.querySelector('tbody')?.textContent).toContain('+4930');

        findButton(root, 'Edit Phone').click();
        expect((await findDialogInput(fixture, 'Phone')).value).toBe('+4930');
        await choose(fixture, 'Kind', 'Email');
        const email: HTMLInputElement = await findDialogInput(fixture, 'Email');
        expect(email.type).toBe('email');
        await type(fixture, email, 'ada@example.com');
        await save(fixture);
        expect(fixture.componentInstance.value().contacts).toEqual([{ shape: 'email', value: 'ada@example.com' }]);
    });

    test('takes nothing when the dialog is cancelled', async () => {
        const [fixture, root] = await render();

        findButton(root, 'Add').click();
        await type(fixture, await findDialogInput(fixture, 'Title'), 'Design');
        findButton(document, 'Cancel').click();
        await fixture.whenStable();
        await new Promise(resolve => setTimeout(resolve));
        expect(fixture.componentInstance.value().positions).toEqual([]);
    });

    test('doesn\'t submit while a required array has no item, and says so at the button that adds one', async () => {
        const [fixture, root] = await render();

        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        const add: HTMLButtonElement = findButton(root, 'Add');
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(document.getElementById(add.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('This field is required.');
        expect(document.activeElement).toBe(add);
    });

    test('shows its label marked as required next to the button that adds an item, and frames the table in red once it is invalid', async () => {
        const [fixture, root] = await render();
        const table: HTMLElement | null = root.querySelector('ui-table');
        const labelId: string | null | undefined = table?.querySelector('table')?.getAttribute('aria-labelledby');
        const label: HTMLElement | null = root.querySelector(`[id="${labelId}"]`);

        expect(label?.firstChild?.textContent?.trim()).toBe('Positions');
        expect(label?.querySelector('[aria-hidden="true"]')?.textContent).toBe('*');
        expect(findButton(root, 'Add').closest('ui-table-actions')?.parentElement).toBe(label?.parentElement);
        expect(table?.classList.contains('border-error')).toBe(false);

        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(table?.classList.contains('border-error')).toBe(true);
    });
});