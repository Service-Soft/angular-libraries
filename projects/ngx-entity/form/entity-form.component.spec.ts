import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { FormComponent } from '@service-soft/ui/form';
import { FormDraftDirective } from '@service-soft/ui/form-draft';
import { FormTestingUtilities } from 'testing/form';
import { describe, expect, test, vi } from 'vitest';
import { ValidationProblem } from 'zibri-contract';

import { EntityFormMode } from './entity-form-mode.type';
import { EntityFormComponent } from './entity-form.component';

class Contact {
    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Email', format: 'email', autocomplete: 'email' })
    email!: string;
}

class Customer {
    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Street', position: { tab: 2, tabName: 'Address' } })
    street!: string;
}

class Account {
    @Property.string({ displayName: 'Email', format: 'email' })
    email!: string;

    @Property.string({ displayName: 'Password', password: true })
    password!: string;
}

class Address {
    @Property.string({ displayName: 'Street' })
    street!: string;

    @Property.string({ displayName: 'City', default: 'Berlin' })
    city!: string;

    // gets the address, not the customer
    @Property.string({ displayName: 'State', required: false, display: address => address.city !== 'Berlin' })
    state?: string;
}

const HEAD_OFFICE: Address = { street: 'Main street 1', city: 'Berlin' };

class Company {
    @Property.object({ displayName: 'Address', cls: () => Address })
    address!: Address;

    @Property.object({
        displayName: 'Billing address',
        cls: () => Address,
        displayStyle: 'dropdown',
        options: [{ label: 'Head office', value: HEAD_OFFICE }]
    })
    billing!: Address;
}

class Delivery {
    @Property.object({ displayName: 'Address', cls: () => Address, required: false })
    address?: Address;
}

class OrderLine {
    @Property.number({ displayName: 'Price', change: line => ({ total: (line.price ?? 0) * (line.quantity ?? 0) }) })
    price!: number;

    @Property.number({ displayName: 'Quantity', change: line => ({ total: (line.price ?? 0) * (line.quantity ?? 0) }) })
    quantity!: number;

    @Property.number({ displayName: 'Total', readonly: true, required: false })
    total?: number;

    // an address without its city, which the order line has
    @Property.object({ displayName: 'Delivery', cls: () => Address, omit: ['city'], required: false })
    delivery?: Address;
}

class Appointment {
    @Property.date({ displayName: 'Day', filter: day => day.getDay() !== 0 })
    day!: Date;

    @Property.date({ displayName: 'Start', displayStyle: 'datetime', minTime: '08:00', maxTime: '18:00' })
    start!: Date;
}

class Invoice {
    @Property.boolean({ displayName: 'Status', displayStyle: 'dropdown', trueLabel: 'Paid', falseLabel: 'Open' })
    paid!: boolean;

    @Property.boolean({ displayName: 'Approved', displayStyle: 'dropdown', mustBeChecked: true })
    approved!: boolean;
}

class Offer {
    @Property.number({ displayName: 'Discount', displayStyle: 'slider', min: 0, max: 50, step: 5, formatValue: value => `${value} %` })
    discount!: number;
}

// a number chosen by its label, like the old dropdownValues.
class Subscription {
    @Property.number({ displayName: 'Billed', options: [{ label: 'Monthly', value: 1 }, { label: 'Yearly', value: 12 }] })
    months!: number;
}

// the id of an entity of the server chosen by its name, like the connection a mirror writes through.
class Mirror {
    @Property.string({
        displayName: 'Connection',
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve([{ label: 'Nextcloud', value: 'c1' }, { label: 'Archive', value: 'c2' }])
    })
    connectionId!: string;
}

// a company whose addresses come from the server, like the offices of the tenant.
class Branch {
    @Property.object({
        displayName: 'Office',
        cls: () => Address,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve([{ label: 'Head office', value: HEAD_OFFICE }])
    })
    office!: Address;
}

enum ContactTopic {
    SOFTWARE = 'software',
    TAKEOVER = 'takeover',
    WEBSITE = 'website',
    OTHER = 'other'
}

class ContactRequest {
    @Property.string({
        displayName: 'What is it about?',
        enum: ContactTopic,
        // a member without a label shows its value
        enumLabels: { [ContactTopic.SOFTWARE]: 'Software', [ContactTopic.TAKEOVER]: 'Takeover', [ContactTopic.OTHER]: 'Something else' },
        displayStyle: 'segmented'
    })
    topic!: ContactTopic;
}

// like a field that loads the entity again, which the server answers as json.
@Component({
    selector: 'ngx-reload-field',
    template: '<button type="button" (click)="reload()">Reload</button>'
})
class ReloadFieldComponent extends BaseEntityFieldDirective<Ticket, unknown> {
    protected reload(): void {
        const json: Partial<Ticket> = JSON.parse('{ "id": "t1", "title": "Write the README", "dueAt": "2026-12-01T00:00:00.000Z" }') as Partial<Ticket>;
        this.entity.set(json);
    }
}

class Ticket {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.date({ displayName: 'Due', required: false })
    dueAt?: Date;

    @Property.custom({ displayName: 'Server', component: async () => await Promise.resolve(ReloadFieldComponent) })
    server?: unknown;
}

@Component({
    selector: 'ngx-host',
    template: `
        <ui-form (submit)="submits.set(submits() + 1)">
            <ngx-entity-form [entity]="entity()" [mode]="mode()" [omit]="omit()" [problems]="problems()" [(value)]="value" (replaced)="replaced.set($event)" /><button type="submit">Save</button>
        </ui-form>
    `,
    imports: [FormComponent, EntityFormComponent]
})
class HostComponent {
    readonly entity: WritableSignal<EntityClass<object>> = signal(Contact);
    readonly mode: WritableSignal<EntityFormMode> = signal('create');
    readonly omit: WritableSignal<string[]> = signal([]);
    readonly value: WritableSignal<Partial<object>> = signal(EntityUtilities.resolveDefaults(Contact));
    readonly problems: WritableSignal<ValidationProblem[]> = signal([]);
    readonly submits: WritableSignal<number> = signal(0);
    readonly replaced: WritableSignal<Partial<object> | undefined> = signal(undefined);
}

@Component({
    selector: 'ngx-draft-host',
    template: '<ui-form uiFormDraft="contact"><ngx-entity-form [entity]="entity" [(value)]="value" /></ui-form>',
    imports: [FormComponent, FormDraftDirective, EntityFormComponent]
})
class DraftHostComponent {
    readonly entity: EntityClass<Contact> = Contact;
    readonly value: WritableSignal<Partial<Contact>> = signal({});
}

async function render(
    entity: EntityClass<object> = Contact,
    mode: EntityFormMode = 'create'
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.entity.set(entity);
    fixture.componentInstance.mode.set(mode);
    // the fields load their components first.
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findInput(root: HTMLElement, label: string): HTMLInputElement {
    const element: HTMLLabelElement | undefined = [...root.querySelectorAll('label')].find(candidate => candidate.textContent?.trim().startsWith(label));
    const input: HTMLElement | null = document.getElementById(element?.htmlFor ?? '');
    if (!(input instanceof HTMLInputElement)) {
        throw new TypeError(`No input labelled "${label}".`);
    }
    return input;
}

async function type(fixture: ComponentFixture<HostComponent>, input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
}

describe('EntityFormComponent', () => {
    test('shows a field for every property, without tabs while all are on one, and changes the values', async () => {
        const [fixture, root] = await render();

        expect(root.querySelector('[role="tablist"]')).toBeNull();
        await type(fixture, findInput(root, 'Name'), 'Ada');
        await type(fixture, findInput(root, 'Email'), 'ada@example.com');
        expect(fixture.componentInstance.value()).toEqual({ name: 'Ada', email: 'ada@example.com' });
    });

    test('names every field by its property, so a form draft keeps what was typed and fills it in again', async () => {
        sessionStorage.clear();
        const fixture: ComponentFixture<DraftHostComponent> = TestBed.createComponent(DraftHostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        for (const [label, text] of [['Name', 'Ada'], ['Email', 'ada@example.com']]) {
            const input: HTMLInputElement = findInput(root, label);
            input.value = text;
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        await fixture.whenStable();
        expect(findInput(root, 'Name').name).toBe('name');
        // which the browser fills in by what the property says it holds
        expect(findInput(root, 'Email').autocomplete).toBe('email');
        fixture.destroy();

        // back on the page, like after a reload: the fields load their components after the first render
        const again: ComponentFixture<DraftHostComponent> = TestBed.createComponent(DraftHostComponent);
        await again.whenStable();
        expect(again.componentInstance.value()).toEqual({ name: 'Ada', email: 'ada@example.com' });
        sessionStorage.clear();
    });

    test('shows the properties of every tab in tabs, named by the property that names them, the first one General', async () => {
        const [, root] = await render(Customer);

        expect([...root.querySelectorAll('[role="tab"]')].map(tab => tab.textContent?.trim())).toEqual(['General', 'Address']);
    });

    test('shows the problems of the server at their fields until the user changes them', async () => {
        const [fixture, root] = await render();
        await type(fixture, findInput(root, 'Email'), 'ada@example.com');

        fixture.componentInstance.problems.set([{ key: 'email', code: 'unique', message: 'This email is taken.' }]);
        await fixture.whenStable();
        const email: HTMLInputElement = findInput(root, 'Email');
        expect(document.getElementById(email.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('This email is taken.');

        await type(fixture, email, 'ada@example.org');
        expect(email.validity.valid).toBe(true);
        expect(email.hasAttribute('aria-invalid')).toBe(false);
    });

    test('opens the tab of the first invalid field when the form is submitted', async () => {
        const [fixture, root] = await render(Customer);
        await type(fixture, findInput(root, 'Name'), 'ACME');

        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(root.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe('Address');
    });

    test('has a password typed twice, with its strength, and sends it once', async () => {
        const [fixture, root] = await render(Account);
        const password: HTMLInputElement = findInput(root, 'Password');
        const repeated: HTMLInputElement = findInput(root, 'Repeat Password');
        expect(password.type).toBe('password');
        expect(password.autocomplete).toBe('new-password');
        await type(fixture, findInput(root, 'Email'), 'ada@example.com');
        await type(fixture, password, 'Secret-123');
        expect(root.textContent).toContain('Password strength: medium');

        await type(fixture, repeated, 'Secret-12');
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(document.getElementById(repeated.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('The passwords differ.');

        await type(fixture, repeated, 'Secret-123');
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(1);
        expect(fixture.componentInstance.value()).toEqual({ email: 'ada@example.com', password: 'Secret-123' });
    });

    test('shows the fields of an inline object in a group, with the defaults of its class and its problems by path', async () => {
        const [fixture, root] = await render(Company);
        fixture.componentInstance.value.set(EntityUtilities.resolveDefaults(Company));
        await fixture.whenStable();
        expect(root.querySelector('fieldset legend')?.textContent?.trim()).toBe('Address');
        expect(findInput(root, 'City').value).toBe('Berlin');
        // its condition gets the address
        expect([...root.querySelectorAll('label')].some(label => label.textContent?.includes('State'))).toBe(false);

        await type(fixture, findInput(root, 'Street'), 'Elm street 2');
        await type(fixture, findInput(root, 'City'), 'Munich');
        expect(fixture.componentInstance.value()).toEqual({ address: { street: 'Elm street 2', city: 'Munich' } });
        expect(findInput(root, 'State')).toBeDefined();

        fixture.componentInstance.problems.set([{ key: 'address.city', code: 'invalid', message: 'We don\'t deliver there.' }]);
        await fixture.whenStable();
        const city: HTMLInputElement = findInput(root, 'City');
        expect(document.getElementById(city.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('We don\'t deliver there.');
    });

    test('requires the fields of an optional object only once one has a value, and leaves it out while empty', async () => {
        const [fixture, root] = await render(Delivery);
        expect(fixture.componentInstance.value()).toEqual({});
        expect(findInput(root, 'Street').required).toBe(false);

        await type(fixture, findInput(root, 'Street'), 'Elm street 2');
        expect(findInput(root, 'City').required).toBe(true);
        expect(fixture.componentInstance.value()).toEqual({ address: { street: 'Elm street 2' } });

        await type(fixture, findInput(root, 'Street'), '');
        expect(fixture.componentInstance.value()).toEqual({});
        expect(findInput(root, 'City').required).toBe(false);
    });

    test('chooses an object of a dropdown, and shows a copy of one as chosen', async () => {
        const [fixture, root] = await render(Company);
        fixture.componentInstance.value.set({ billing: { ...HEAD_OFFICE } });
        await fixture.whenStable();
        const select: HTMLSelectElement | null = root.querySelector('select');
        expect(select?.selectedOptions[0]?.textContent?.trim()).toBe('Head office');

        fixture.componentInstance.value.set({});
        await fixture.whenStable();
        if (select == undefined) {
            throw new Error('The select did not render.');
        }
        select.value = '0';
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ billing: HEAD_OFFICE });
    });

    test('leaves out the properties it omits', async () => {
        const [fixture, root] = await render(OrderLine);
        fixture.componentInstance.omit.set(['total', 'delivery']);
        await fixture.whenStable();
        const labels: string[] = [...root.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim());
        expect(labels).toEqual(['Price', 'Quantity']);
    });

    test('changes the values a changed property says, and leaves out the properties an object omits', async () => {
        const [fixture, root] = await render(OrderLine);
        await type(fixture, findInput(root, 'Price'), '4');
        await type(fixture, findInput(root, 'Quantity'), '3');
        expect(fixture.componentInstance.value()).toEqual({ price: 4, quantity: 3, total: 12 });
        expect(findInput(root, 'Total').value).toBe('12');

        expect([...root.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim())).not.toContain('City');
        expect([...root.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim())).toContain('Street');
    });

    test('refuses a day the filter of a date refuses, and a time outside of the times of its day', async () => {
        const [fixture, root] = await render(Appointment);
        // a Sunday, and a time before the first of the day
        fixture.componentInstance.value.set({ day: new Date(2026, 10, 15), start: new Date(2026, 10, 16, 7, 0) });
        await fixture.whenStable();
        expect(findInput(root, 'Day').checkValidity()).toBe(false);
        expect(findInput(root, 'Start').checkValidity()).toBe(false);

        fixture.componentInstance.value.set({ day: new Date(2026, 10, 16), start: new Date(2026, 10, 16, 8, 0) });
        await fixture.whenStable();
        expect(findInput(root, 'Day').checkValidity()).toBe(true);
        expect(findInput(root, 'Start').checkValidity()).toBe(true);
    });

    test('chooses a boolean of a select by its labelled answers, which has to be true when it must be checked', async () => {
        const [fixture, root] = await render(Invoice);
        const [status, approved] = [...root.querySelectorAll('select')];
        expect([...status?.options ?? []].map(option => option.textContent.trim()).filter(text => text !== '')).toEqual(['Paid', 'Open']);
        expect([...approved?.options ?? []].map(option => option.textContent.trim()).filter(text => text !== '')).toEqual(['Yes', 'No']);
        expect(approved?.checkValidity()).toBe(false);

        if (status == undefined || approved == undefined) {
            throw new Error('The selects did not render.');
        }
        status.value = '0';
        status.dispatchEvent(new Event('change'));
        approved.value = '0';
        approved.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ paid: true, approved: true });
        expect(approved.checkValidity()).toBe(true);
    });

    test('moves a slider in the steps of its property, and shows its number as the property formats it', async () => {
        const [, root] = await render(Offer);
        const slider: HTMLInputElement | null = root.querySelector('input[type="range"]');
        expect(slider?.step).toBe('5');
        expect(root.querySelector('output')?.textContent.trim()).toBe('0 %');
    });

    test('chooses a number of its options by their labels', async () => {
        const [fixture, root] = await render(Subscription);
        const select: HTMLSelectElement | null = root.querySelector('select');
        if (select == undefined) {
            throw new Error('The select did not render.');
        }
        expect([...select.options].map(option => option.textContent.trim()).filter(text => text !== '')).toEqual(['Monthly', 'Yearly']);

        select.value = '1';
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ months: 12 });
    });

    test('chooses a string of a dropdown whose options are loaded by their labels', async () => {
        const [fixture, root] = await render(Mirror);
        const select: HTMLSelectElement | null = root.querySelector('select');
        if (select == undefined) {
            throw new Error('The select did not render.');
        }
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect([...select.options].map(option => option.textContent.trim()).filter(text => text !== '')).toEqual(['Nextcloud', 'Archive']);
        });

        select.value = '1';
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ connectionId: 'c2' });
    });

    test('chooses an object of a dropdown whose options are loaded', async () => {
        const [fixture, root] = await render(Branch);
        fixture.componentInstance.value.set({ office: { ...HEAD_OFFICE } });
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(root.querySelector('select')?.selectedOptions[0]?.textContent?.trim()).toBe('Head office');
        });
    });

    test('shows a segmented enum as segments named by the labels of its members, and chooses one', async () => {
        const [fixture, root] = await render(ContactRequest);
        const radios: HTMLInputElement[] = [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
        expect(root.querySelector('select')).toBeNull();
        expect(root.querySelector('fieldset legend')?.textContent).toContain('What is it about?');
        expect(radios.map(radio => radio.closest('label')?.textContent?.trim())).toEqual(['Software', 'Takeover', 'website', 'Something else']);
        expect(radios.every(radio => radio.name === 'topic' && radio.required)).toBe(true);

        radios[1]?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ topic: ContactTopic.TAKEOVER });
        expect(radios[1]?.checked).toBe(true);
    });

    test('shows the entity a field replaced the values with in every field, made from its json, and emits it', async () => {
        const [fixture, root] = await render(Ticket, 'update');
        fixture.componentInstance.value.set({ id: 't1', title: 'Write the docs' });
        await fixture.whenStable();
        await type(fixture, findInput(root, 'Title'), 'Something else');

        FormTestingUtilities.click(root, 'Reload');
        await fixture.whenStable();
        const replaced: Partial<Ticket> = { id: 't1', title: 'Write the README', dueAt: new Date('2026-12-01T00:00:00.000Z') };
        expect(findInput(root, 'Title').value).toBe('Write the README');
        expect(fixture.componentInstance.value()).toEqual(replaced);
        expect(fixture.componentInstance.replaced()).toEqual(replaced);
    });

    test('keeps the password of an existing entity while its field stays empty', async () => {
        const [fixture, root] = await render(Account, 'update');
        fixture.componentInstance.value.set({ email: 'ada@example.com' });
        await fixture.whenStable();
        const password: HTMLInputElement = findInput(root, 'Password');
        expect(password.required).toBe(false);
        expect(findInput(root, 'Repeat Password').required).toBe(false);

        // a new one has to be repeated
        await type(fixture, password, 'Secret-123');
        expect(findInput(root, 'Repeat Password').required).toBe(true);
    });
});