import { Component, ErrorHandler, inject, Injectable, InjectionToken, Injector, LOCALE_ID, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityCallbacksUtilities, EntityCallbackSet, NumberPropertyDefinition } from '@service-soft/entity-form-definitions';
import { EntityClass, EntityDefinitionUtilities, EntityUtilities, Property, StringOption, ValidateCustom } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { FormComponent } from '@service-soft/ui/form';
import { FormDraftDirective } from '@service-soft/ui/form-draft';
import { FormTestingUtilities } from 'testing/form';
import { describe, expect, test, vi } from 'vitest';
import { PERSONAL_DATA_PLACEHOLDERS_KEY, ValidationProblem } from 'zibri-contract';

import { EntityFormMode } from './entity-form-mode.type';
import { EntityFormComponent } from './entity-form.component';

class Contact {
    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Email', format: 'email', autocomplete: 'email' })
    email!: string;
}

// texts an app configures, which the decorators inject rather than know.
type IbanTexts = {
    label: string,
    hint: string,
    invalid: string
};

const IBAN_TEXTS: InjectionToken<IbanTexts> = new InjectionToken<IbanTexts>('IBAN_TEXTS');

const GERMAN_IBAN_TEXTS: IbanTexts = { label: 'IBAN', hint: 'The account the money goes to', invalid: 'Not a German IBAN.' };

class GermanAccount {
    @Property.string({
        displayName: () => inject(IBAN_TEXTS).label,
        description: () => inject(IBAN_TEXTS).hint,
        validate: iban => iban.startsWith('DE') ? undefined : inject(IBAN_TEXTS).invalid
    })
    iban!: string;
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

// where an invoice is sent electronically, like a Leitweg-ID, by its scheme chosen from a dropdown.
class ElectronicAddress {
    @Property.string({ displayName: 'Scheme', displayStyle: 'dropdown', options: [{ label: 'Leitweg-ID', value: '0204' }, { label: 'Email', value: 'EM' }] })
    scheme!: string;

    @Property.string({ displayName: 'Electronic address' })
    value!: string;
}

class Recipient {
    @Property.object({ displayName: 'Electronic invoice address', cls: () => ElectronicAddress, required: false })
    electronicAddress?: ElectronicAddress;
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

// what the lookup of each code still waits for, which the tests answer: a name, or an error
const lookups: Map<string, { resolve: (name: string) => void, reject: (error: Error) => void }> = new Map();

class Basket {
    @Property.array({
        displayName: 'Items',
        items: { type: 'object', cls: () => OrderLine, displayStyle: 'rows' },
        change: basket => ({ price: (basket.items ?? []).reduce((sum, item) => sum + (item.price ?? 0), 0) })
    })
    items!: OrderLine[];

    @Property.number({ displayName: 'Basket price', readonly: true, required: false })
    price?: number;
}

class CodeLookup {
    @Property.string({
        displayName: 'Code',
        change: lookup => new Promise<Partial<CodeLookup>>((resolve, reject) => {
            lookups.set(lookup.code ?? '', { resolve: name => resolve({ name }), reject });
        })
    })
    code!: string;

    @Property.string({ displayName: 'Name', required: false })
    name?: string;

    @Property.string({ displayName: 'Note', required: false })
    note?: string;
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

// a number whose empty value means what its placeholder says, resolved in the injection context of the field.
class Renewal {
    @Property.number({
        displayName: 'Renewed every',
        options: [{ label: 'Month', value: 1 }, { label: 'Year', value: 12 }],
        required: false,
        placeholder: () => `As the plan says, ${inject(LOCALE_ID)}`
    })
    months?: number;
}

// a text and a password whose empty values mean what their placeholders say, which follow the other values of the form.
class Speaker {
    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Called', required: false, placeholder: speaker => `As the name says: ${speaker.name ?? 'none'}` })
    calledBy?: string;

    // like one kept by the server, which never answers it
    @Property.string({
        displayName: 'PIN',
        required: false,
        password: true,
        confirmation: false,
        placeholder: speaker => speaker.name == undefined ? '' : 'Kept'
    })
    pin?: string;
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

// the connections of each kind of server, which the server answers for the kind.
const CONNECTIONS: Record<string, StringOption[]> = {
    nextcloud: [{ label: 'Nextcloud', value: 'c1' }, { label: 'Shared', value: 'c3' }],
    webDav: [{ label: 'Archive', value: 'c2' }, { label: 'Shared', value: 'c3' }]
};

// a mirror that writes through a connection of the kind of server the user chose.
class KindMirror {
    @Property.string({ displayName: 'Kind', displayStyle: 'dropdown', options: ['nextcloud', 'webDav'] })
    kind!: string;

    @Property.string({
        displayName: 'Connection',
        displayStyle: 'dropdown',
        loadOptions: async mirror => await Promise.resolve(CONNECTIONS[mirror.kind ?? ''] ?? []),
        loadOptionsDependsOn: ['kind']
    })
    connectionId!: string;
}

// the connections an app holds, like a service that keeps the ones of a board up to date.
@Injectable({ providedIn: 'root' })
class ConnectionStore {
    readonly connections: WritableSignal<StringOption[]> = signal([{ label: 'Nextcloud', value: 'c1' }]);
}

// a mirror whose connections are the ones the app holds, read before the loader awaits anything.
class StoredMirror {
    @Property.string({
        displayName: 'Connection',
        displayStyle: 'dropdown',
        loadOptions: async () => {
            const connections: StringOption[] = inject(ConnectionStore).connections();
            return await Promise.resolve(connections);
        }
    })
    connectionId!: string;
}

// the searches of the connections, each as the kind and what the user typed.
const searches: string[] = [];

// a mirror whose connections are searched for what the user types, like among more than the server answers at once.
class SearchedMirror {
    @Property.string({ displayName: 'Kind', displayStyle: 'dropdown', options: ['nextcloud', 'webDav'] })
    kind!: string;

    @Property.string({
        displayName: 'Connection',
        // only a text finds connections, like a server that answers none for an empty search
        searchOptions: async (search, mirror) => {
            searches.push(`${mirror.kind ?? ''}:${search}`);
            const connections: StringOption[] = CONNECTIONS[mirror.kind ?? ''] ?? [];
            return await Promise.resolve(search === '' ? [] : connections.filter(option => option.label.toLowerCase().includes(search.toLowerCase())));
        },
        loadOptionsDependsOn: ['kind']
    })
    connectionId!: string;
}

// a payment of at most what is still open of its invoice, in the minor units of its currency.
class Payment {
    @Property.number({ displayName: 'Open', display: false })
    open!: number;

    @Property.number({ displayName: 'Decimals', display: false, required: false })
    fractionDigits?: number;

    @Property.number({
        displayName: 'Amount',
        min: 0.01,
        max: payment => payment.open,
        step: payment => 1 / (10 ** (payment.fractionDigits ?? 2)),
        placeholder: payment => `Up to ${payment.open}`
    })
    amount!: number;
}

// a connection whose url looks different for each kind of server.
class KindConnection {
    @Property.string({ displayName: 'Kind', displayStyle: 'dropdown', options: ['nextcloud', 'webDav'] })
    kind!: string;

    @Property.string({
        displayName: 'URL',
        description: connection => connection.kind === 'nextcloud'
            ? 'Like https://cloud.example.com/remote.php/dav/files/ada/'
            : 'The address of the folder'
    })
    url!: string;
}

class S3Settings {
    @Property.string({ displayName: 'Bucket' })
    bucket!: string;
}

// a transport whose settings are the ones of the kind the user chose.
class Transport {
    @Property.string({ displayName: 'Kind', displayStyle: 'dropdown', options: ['s3', 'note'], required: false })
    kind?: string;

    @Property.oneOf<Transport>({
        displayName: 'Settings',
        shape: transport => transport.kind,
        shapes: {
            s3: { type: 'object', cls: () => S3Settings },
            note: { type: 'string', displayStyle: 'textarea', default: 'Copied by hand' }
        }
    })
    settings!: S3Settings | string;
}

// a customer who is reached in the way they chose, which the form asks for first.
class Reachable {
    @Property.oneOf({
        displayName: 'Contact',
        shapeDisplayName: 'Contact by',
        shapeLabels: { email: 'Email', phone: 'Phone' },
        shapes: { email: { type: 'string', format: 'email' }, phone: { type: 'string', default: '+49' } }
    })
    contact!: { shape: 'email', value: string } | { shape: 'phone', value: string };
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
// a customer as a user is answered who may not read personal data: a pseudonym of the name of a person, a masked iban,
// and a reference that can't change once the customer exists
@ValidateCustom<LockedCustomer>(customer => /^DE\d{20}$/.test(customer.iban)
    ? []
    : [{ property: 'iban', code: 'invalid', message: 'Not a German IBAN.' }])
class LockedCustomer {
    @Property.string({ displayName: 'Name', locked: (customer: Partial<LockedCustomer>) => customer.company !== true })
    name!: string;

    @Property.boolean({ displayName: 'Company' })
    company!: boolean;

    @Property.string({ displayName: 'IBAN', locked: true })
    iban!: string;

    @Property.string({ displayName: 'Reference', readonly: (_customer, _parent, mode) => mode === 'update' })
    reference!: string;
}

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

// a field of its own without an input that says its value is missing, like a list of lines.
@Component({
    selector: 'ngx-amounts-field',
    template: '<button type="button" (click)="value.set([5])">Add an amount</button>'
})
class AmountsFieldComponent extends BaseEntityFieldDirective<Budget, number[]> {}

// a rule that reads a value of a field of its own, which it can only do once the field gave it one.
@ValidateCustom<Budget>(budget => budget.amounts.length > 1 ? [] : [{ code: 'tooFew', message: 'Plan at least two amounts.' }])
class Budget {
    @Property.custom({ displayName: 'Amounts', component: async () => await Promise.resolve(AmountsFieldComponent) })
    amounts!: number[];
}

type Entry = { debit: number, credit: number };

// a rule of the entity as a whole, as the api shares it with the frontend
const ENTRY_CALLBACKS: EntityCallbackSet<Entry> = EntityCallbacksUtilities
    .define<Entry>('Entry', {})
    .withRule(entry => [
        ...entry.debit < 0 ? [{ property: 'debit', code: 'negative' }] as const : [],
        ...entry.debit === entry.credit ? [] : [{ code: 'unbalanced', values: { difference: entry.debit - entry.credit } }] as const
    ])
    .translate({
        negative: () => 'Book no negative amounts.',
        unbalanced: ({ difference }) => `Debits and credits differ by ${difference}.`
    });

function amount(displayName: string): NumberPropertyDefinition {
    return {
        displayName,
        description: undefined,
        required: true,
        display: true,
        readonly: false,
        locked: false,
        omitForCreate: false,
        omitForUpdate: false,
        defaultWidths: [6, 6, 12],
        position: {},
        default: undefined,
        change: undefined,
        type: 'number',
        displayStyle: 'line',
        format: 'number',
        min: undefined,
        max: undefined,
        step: undefined,
        formatValue: undefined,
        enum: undefined,
        enumLabels: {},
        options: undefined,
        loadOptions: undefined,
        loadOptionsDependsOn: undefined,
        placeholder: undefined
    };
}

const ENTRY: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(
    {
        name: 'Entry',
        properties: [{ key: 'debit', definition: amount('Debit') }, { key: 'credit', definition: amount('Credit') }],
        validate: [{ callback: 'Entry.validate' }]
    },
    { callbacks: [ENTRY_CALLBACKS], relations: {}, components: {} }
);

// the text of a rule of a class written by hand, which the app configures
const UNBALANCED_TEXT: InjectionToken<string> = new InjectionToken<string>('UNBALANCED_TEXT');

@ValidateCustom<Transfer>(transfer => transfer.debit === transfer.credit ? [] : [{ code: 'unbalanced', message: inject(UNBALANCED_TEXT) }])
class Transfer {
    @Property.number({ displayName: 'Debit' })
    debit!: number;

    @Property.number({ displayName: 'Credit' })
    credit!: number;
}

// a line of a journal entry, which books a debit or a credit, and can't change its amounts once the entry is posted
@ValidateCustom<JournalLine>(line => (line.debit == undefined) === (line.credit == undefined)
    ? [{ property: 'debit', code: 'oneSide', message: 'Book either a debit or a credit.' }]
    : [])
class JournalLine {
    @Property.string({ displayName: 'Account', defaultWidths: [6, 6, 12] })
    account!: string;

    @Property.number({
        displayName: 'Debit',
        required: false,
        readonly: (_line, entry?: Partial<JournalEntry>) => entry?.posted === true,
        defaultWidths: [3, 3, 12]
    })
    debit?: number;

    @Property.number({ displayName: 'Credit', required: false, defaultWidths: [3, 3, 12] })
    credit?: number;
}

class JournalEntry {
    @Property.boolean({ displayName: 'Posted' })
    posted!: boolean;

    @Property.array({
        displayName: 'Lines',
        minItems: 2,
        maxItems: 3,
        items: { type: 'object', cls: () => JournalLine, displayStyle: 'rows', addLabel: 'Add line' },
        summary: entry => [{ label: 'Total debit', value: String((entry.lines ?? []).reduce((sum, line) => sum + (line.debit ?? 0), 0)) }]
    })
    lines!: JournalLine[];
}

// how many bank accounts the app has, which bounds the rules of the bank accounts
const BANK_ACCOUNT_COUNT: InjectionToken<number> = new InjectionToken<number>('BANK_ACCOUNT_COUNT');

class BankRule {
    @Property.string({ displayName: 'Bank account' })
    bankAccount!: string;
}

class BankRules {
    @Property.array({
        displayName: 'Bank rules',
        required: false,
        description: 'One rule per bank account.',
        maxItems: () => inject(BANK_ACCOUNT_COUNT),
        items: { type: 'object', cls: () => BankRule, displayStyle: 'rows', addLabel: 'Add rule' }
    })
    rules!: BankRule[];
}

class VisitAddress {
    @Property.string({ displayName: 'Country' })
    country!: string;

    @Property.string({ displayName: 'City' })
    city!: string;
}

// what is worked out of what changed inside of an object
class Visit {
    @Property.object({
        displayName: 'Address',
        cls: () => VisitAddress,
        change: ({ address, moves }, previous) => address?.country === previous.address?.country
            ? {}
            : { moves: [...moves ?? [], `${previous.address?.country ?? '-'} to ${address?.country ?? '-'}`] }
    })
    address!: VisitAddress;

    moves?: string[];
}

// objects whose fields span several lines, and ones of a line each
class Rows {
    @Property.array({ displayName: 'Divided', minItems: 2, items: { type: 'object', cls: () => BankRule, displayStyle: 'rows', divided: true } })
    divided!: BankRule[];

    @Property.array({ displayName: 'Plain', minItems: 2, items: { type: 'object', cls: () => BankRule, displayStyle: 'rows' } })
    plain!: BankRule[];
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
    readonly value: WritableSignal<Partial<object>> = signal(EntityUtilities.resolveDefaults(Contact, inject(Injector)));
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

function findSelect(root: HTMLElement): HTMLSelectElement {
    const select: HTMLSelectElement | null = root.querySelector('select');
    if (select == undefined) {
        throw new TypeError('No select.');
    }
    return select;
}

// the inputs of every field labelled so, like the ones of each row of an array.
function findInputs(root: HTMLElement, label: string): HTMLInputElement[] {
    return [...root.querySelectorAll('label')]
        .filter(candidate => candidate.textContent?.trim().startsWith(label))
        .map(candidate => document.getElementById(candidate.htmlFor))
        .filter(input => input instanceof HTMLInputElement);
}

function findButton(root: HTMLElement, label: string): HTMLButtonElement {
    const button: HTMLButtonElement | undefined = [...root.querySelectorAll('button')]
        .find(candidate => (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) === label);
    if (button == undefined) {
        throw new TypeError(`No button "${label}".`);
    }
    return button;
}

// types a value without waiting for the form, which a change still waiting for its values keeps from being stable.
function enter(input: HTMLInputElement, text: string): void {
    input.value = text;
    input.dispatchEvent(new Event('input'));
}

async function type(fixture: ComponentFixture<HostComponent>, input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
}

// the texts of the badges drawn behind the input of a field.
function findBadges(root: HTMLElement, label: string): string[] {
    const element: HTMLLabelElement | undefined = [...root.querySelectorAll('label')].find(candidate => candidate.textContent?.trim().startsWith(label));
    const layer: Element | null | undefined = document.getElementById(element?.htmlFor ?? '')?.parentElement?.querySelector('ui-input-text-badges');
    return [...layer?.querySelectorAll('span[class]:not([class=""])') ?? []].map(badge => badge.textContent);
}

describe('EntityFormComponent', () => {
    test('shows a field for every property, without tabs while all are on one, and changes the values', async () => {
        const [fixture, root] = await render();

        expect(root.querySelector('[role="tablist"]')).toBeNull();
        await type(fixture, findInput(root, 'Name'), 'Ada');
        await type(fixture, findInput(root, 'Email'), 'ada@example.com');
        expect(fixture.componentInstance.value()).toEqual({ name: 'Ada', email: 'ada@example.com' });
    });

    test('shows the placeholders of personal data the server answered as badges of the text fields, which follow an edit', async () => {
        class CallNote {
            @Property.string({ displayName: 'Subject' })
            subject!: string;

            @Property.string({ displayName: 'Note', displayStyle: 'textarea' })
            note!: string;
        }
        const [fixture, root] = await render(CallNote);
        // how zibri answers a note to someone who may not read personal data.
        fixture.componentInstance.value.set(Object.assign(new CallNote(), {
            subject: 'Call pseudonym-3f2a9c41d07e',
            note: 'Reached at [redacted].',
            [PERSONAL_DATA_PLACEHOLDERS_KEY]: {
                subject: [{ start: 5, length: 22, kind: 'pseudonym' }],
                note: [{ start: 11, length: 10, kind: 'redacted' }]
            }
        }));
        await fixture.whenStable();
        expect(findBadges(root, 'Subject')).toEqual(['pseudonym-3f2a9c41d07e']);
        expect(findBadges(root, 'Note')).toEqual(['[redacted]']);

        // Backspace at the end of the pseudonym
        const subject: HTMLInputElement = findInput(root, 'Subject');
        subject.value = 'Call pseudonym-3f2a9c41d07';
        subject.setSelectionRange(26, 26);
        subject.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        expect(Reflect.get(fixture.componentInstance.value(), 'subject')).toBe('Call ');
        expect(findBadges(root, 'Subject')).toEqual([]);
        expect(findBadges(root, 'Note')).toEqual(['[redacted]']);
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

    test('takes a label, a hint and a rule that inject the texts of the app, and refuses a text the rule refuses', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: IBAN_TEXTS, useValue: GERMAN_IBAN_TEXTS }] });
        const [fixture, root] = await render(GermanAccount);

        const iban: HTMLInputElement = findInput(root, 'IBAN');
        expect(document.getElementById(iban.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('The account the money goes to');
        await type(fixture, iban, 'FR7630006000011234567890189');
        expect(iban.validationMessage).toBe('Not a German IBAN.');

        await type(fixture, iban, 'DE89370400440532013000');
        expect(iban.validity.valid).toBe(true);
        // an empty text is left to required
        await type(fixture, iban, '');
        expect(iban.validity.valueMissing).toBe(true);
        expect(iban.validity.customError).toBe(false);
    });

    test('takes a hint of the values of the form, which follows them', async () => {
        const [fixture, root] = await render(KindConnection);
        const hint: () => string | undefined = () => {
            const url: HTMLInputElement = findInput(root, 'URL');
            return document.getElementById(url.getAttribute('aria-describedby') ?? '')?.textContent?.trim();
        };
        expect(hint()).toBe('The address of the folder');

        const kind: HTMLSelectElement = findSelect(root);
        kind.value = '0';
        kind.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(hint()).toBe('Like https://cloud.example.com/remote.php/dav/files/ada/');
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
        fixture.componentInstance.value.set(EntityUtilities.resolveDefaults(Company, TestBed.inject(Injector)));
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

    test('lets the user empty a dropdown of an optional object again, which the object requires once it has a value', async () => {
        const [fixture, root] = await render(Recipient);
        const select: HTMLSelectElement | null = root.querySelector('select');
        if (select == undefined) {
            throw new Error('The select did not render.');
        }

        select.value = '0';
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ electronicAddress: { scheme: '0204' } });
        expect(select.required).toBe(true);
        // the empty option stays, so the choice can be undone
        expect(select.options[0]?.disabled).toBe(false);

        select.value = '';
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({});
        expect(select.required).toBe(false);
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

    test('tells what changes others the values before', async () => {
        const [fixture, root] = await render(Visit);
        await type(fixture, findInput(root, 'Country'), 'IE');
        await type(fixture, findInput(root, 'City'), 'Dublin');
        await type(fixture, findInput(root, 'Country'), 'FR');
        expect(fixture.componentInstance.value()).toEqual({ address: { country: 'FR', city: 'Dublin' }, moves: ['- to IE', 'IE to FR'] });
    });

    test('changes the values an array says once the user changes a value of one of its rows', async () => {
        const [fixture, root] = await render(Basket);
        fixture.componentInstance.value.set({ items: [{ price: 1, quantity: 1 }, { price: 2, quantity: 1 }] });
        await fixture.whenStable();
        const [, second] = findInputs(root, 'Price');
        if (second == undefined) {
            throw new Error('No price of the second item.');
        }
        await type(fixture, second, '5');
        expect(fixture.componentInstance.value()).toMatchObject({ items: [{ price: 1 }, { price: 5 }], price: 6 });
        expect(findInput(root, 'Basket price').value).toBe('6');
    });

    test('changes the values a changed property resolves once it does, into the values by then, and drops what an earlier change resolves', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }] });
        const [fixture, root] = await render(CodeLookup);
        // typed without waiting for the form to be stable, which it is once the lookups resolved
        enter(findInput(root, 'Code'), 'A1');
        enter(findInput(root, 'Code'), 'B2');
        enter(findInput(root, 'Note'), 'typed meanwhile');

        lookups.get('A1')?.resolve('Ada');
        lookups.get('B2')?.resolve('Bob');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ code: 'B2', name: 'Bob', note: 'typed meanwhile' });
        expect(findInput(root, 'Name').value).toBe('Bob');

        enter(findInput(root, 'Code'), 'C3');
        const failed: Error = new Error('The lookup failed.');
        lookups.get('C3')?.reject(failed);
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ code: 'C3', name: 'Bob', note: 'typed meanwhile' });
        expect(errors).toEqual([failed]);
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

    test('says what an empty select means by its placeholder', async () => {
        const [, root] = await render(Renewal);

        expect(root.textContent).toContain('As the plan says, en-US');
    });

    test('says what an empty text means by its placeholder, which follows the values of the form', async () => {
        const [fixture, root] = await render(Speaker);
        expect(findInput(root, 'Called').placeholder).toBe('As the name says: none');
        expect(findInput(root, 'PIN').placeholder).toBe('');

        await type(fixture, findInput(root, 'Name'), 'Ada');
        expect(findInput(root, 'Called').placeholder).toBe('As the name says: Ada');
        expect(findInput(root, 'PIN').placeholder).toBe('Kept');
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

    test('loads the options of a dropdown again when a value they depend on changes, and empties a value they no longer offer', async () => {
        const [fixture, root] = await render(KindMirror);
        const [kind, connection] = [...root.querySelectorAll('select')];
        const findLabels: () => string[] = () => [...connection.options].map(option => option.textContent.trim()).filter(text => text !== '');
        fixture.componentInstance.value.set({ kind: 'nextcloud', connectionId: 'c1' });
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['Nextcloud', 'Shared']);
        });
        expect(fixture.componentInstance.value()).toEqual({ kind: 'nextcloud', connectionId: 'c1' });

        kind.value = '1';
        kind.dispatchEvent(new Event('change'));
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['Archive', 'Shared']);
        });
        expect(fixture.componentInstance.value()).toEqual({ kind: 'webDav' });

        connection.value = '1';
        connection.dispatchEvent(new Event('change'));
        kind.value = '0';
        kind.dispatchEvent(new Event('change'));
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['Nextcloud', 'Shared']);
        });
        expect(fixture.componentInstance.value()).toEqual({ kind: 'nextcloud', connectionId: 'c3' });
    });

    test('shows a field of several lines with the lines of the property, or with those of the inputs', async () => {
        class Article {
            @Property.string({ displayName: 'Summary', displayStyle: 'textarea' })
            summary!: string;

            @Property.string({ displayName: 'Body', displayStyle: 'textarea', rows: 6 })
            body!: string;
        }
        const [, root] = await render(Article);

        expect([...root.querySelectorAll('textarea')].map(textarea => textarea.rows)).toEqual([3, 6]);
    });

    test('loads the options of a dropdown again when a signal their loader reads changes', async () => {
        const [fixture, root] = await render(StoredMirror);
        const select: HTMLSelectElement = findSelect(root);
        const findLabels: () => string[] = () => [...select.options].map(option => option.textContent.trim()).filter(text => text !== '');
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['Nextcloud']);
        });

        TestBed.inject(ConnectionStore).connections.set([{ label: 'Nextcloud', value: 'c1' }, { label: 'Archive', value: 'c2' }]);

        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['Nextcloud', 'Archive']);
        });
    });

    test('searches the options of a string for what the user types, keeps the label of the chosen one, and empties it once a value the search depends on changes', async () => {
        searches.length = 0;
        const [fixture, root] = await render(SearchedMirror);
        // first without a kind, which the form has once it shows
        fixture.componentInstance.value.set({ kind: 'nextcloud' });
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(searches).toEqual([':', 'nextcloud:']);
        });
        const combobox: HTMLInputElement | null = root.querySelector<HTMLInputElement>('input[role="combobox"]');
        if (combobox == undefined) {
            throw new Error('The searchable select did not render.');
        }

        combobox.focus();
        combobox.value = ' sha ';
        combobox.dispatchEvent(new Event('input'));
        const option: HTMLElement = await vi.waitFor(async () => {
            await fixture.whenStable();
            return [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(candidate => candidate.textContent.trim() === 'Shared')
                ?? Promise.reject(new Error('Nothing was found yet.'));
        });
        // a moment after the user stopped typing, once
        expect(searches).toEqual([':', 'nextcloud:', 'nextcloud:sha']);
        option.click();
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(searches).toEqual([':', 'nextcloud:', 'nextcloud:sha', 'nextcloud:']);
        });
        expect(fixture.componentInstance.value()).toEqual({ kind: 'nextcloud', connectionId: 'c3' });
        // the search without a text finds nothing, and the label of the chosen one still shows
        expect(combobox.value).toBe('Shared');

        const kind: HTMLSelectElement = findSelect(root);
        kind.value = '1';
        kind.dispatchEvent(new Event('change'));
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(searches.at(-1)).toBe('webDav:');
        });
        expect(fixture.componentInstance.value()).toEqual({ kind: 'webDav' });
        expect(combobox.value).toBe('');
    });

    test('takes a number up to a max and on steps that depend on the entity, and says the max while it is empty', async () => {
        const [fixture, root] = await render(Payment);
        fixture.componentInstance.value.set({ open: 119 });
        await fixture.whenStable();
        const input: HTMLInputElement = findInput(root, 'Amount');

        expect([input.min, input.max, input.step, input.placeholder]).toEqual(['0.01', '119', '0.01', 'Up to 119']);
        fixture.componentInstance.value.set({ open: 40, fractionDigits: 0 });
        await fixture.whenStable();
        expect([input.max, input.step]).toEqual(['40', '1']);
    });

    test('shows the field of the shape the entity picks, which starts with its default or the value it had before', async () => {
        const [fixture, root] = await render(Transport);
        fixture.componentInstance.value.set({});
        await fixture.whenStable();
        const kind: HTMLSelectElement = findSelect(root);
        const choose: (index: number) => Promise<void> = async index => {
            kind.value = String(index);
            kind.dispatchEvent(new Event('change'));
            await fixture.whenStable();
        };
        expect([...root.querySelectorAll('label')].map(label => label.textContent.trim())).toEqual(['Kind']);

        await choose(0);
        expect(fixture.componentInstance.value()).toEqual({ kind: 's3', settings: {} });
        expect(root.querySelector('fieldset legend')?.textContent?.trim()).toBe('Settings');
        await type(fixture, findInput(root, 'Bucket'), 'backups');

        await choose(1);
        expect(fixture.componentInstance.value()).toEqual({ kind: 'note', settings: 'Copied by hand' });
        expect(root.querySelector('textarea')?.value).toBe('Copied by hand');

        await choose(0);
        expect(fixture.componentInstance.value()).toEqual({ kind: 's3', settings: { bucket: 'backups' } });
        expect(findInput(root, 'Bucket').value).toBe('backups');
    });

    test('asks for the shape of zibri\'s { shape, value } first, and shows the field of the value named by it', async () => {
        const [fixture, root] = await render(Reachable);
        fixture.componentInstance.value.set({});
        await fixture.whenStable();
        const shape: HTMLSelectElement = findSelect(root);
        const choose: (index: number) => Promise<void> = async index => {
            shape.value = String(index);
            shape.dispatchEvent(new Event('change'));
            await fixture.whenStable();
        };
        expect([...root.querySelectorAll('label')].map(label => label.textContent.trim())).toEqual(['Contact by *']);
        expect([...shape.options].map(option => option.textContent.trim()).filter(text => text !== '')).toEqual(['Email', 'Phone']);

        await choose(1);
        expect(fixture.componentInstance.value()).toEqual({ contact: { shape: 'phone', value: '+49' } });
        await type(fixture, findInput(root, 'Phone'), '+4930');
        expect(fixture.componentInstance.value()).toEqual({ contact: { shape: 'phone', value: '+4930' } });

        await choose(0);
        expect(fixture.componentInstance.value()).toEqual({ contact: { shape: 'email', value: undefined } });
        expect(findInput(root, 'Email').type).toBe('email');

        await choose(1);
        expect(findInput(root, 'Phone').value).toBe('+4930');
        fixture.componentInstance.problems.set([{ key: 'contact.value', code: 'invalid', message: 'No such number.' }]);
        await fixture.whenStable();
        const phone: HTMLInputElement = findInput(root, 'Phone');
        expect(document.getElementById(phone.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('No such number.');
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

    test('shows the problems of the rule of the entity once its fields are valid, and doesn\'t submit while it has any', async () => {
        const [fixture, root] = await render(ENTRY);
        fixture.componentInstance.value.set({});
        await fixture.whenStable();
        const callout: () => string | undefined = () => root.querySelector('ui-callout')?.textContent.trim();

        // a field is missing, so the rule doesn't run yet
        await type(fixture, findInput(root, 'Debit'), '100');
        expect(callout()).toBeUndefined();
        await type(fixture, findInput(root, 'Credit'), '90');
        expect(callout()).toContain('Debits and credits differ by 10.');
        expect(callout()).toContain('Error');

        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);
        expect(document.activeElement).toBe(root.querySelector('ui-callout'));

        await type(fixture, findInput(root, 'Credit'), '100');
        expect(callout()).toBeUndefined();
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(1);
    });

    test('runs the rule of a class written by hand in its injection context, like with the texts of the app', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: UNBALANCED_TEXT, useValue: 'Soll und Haben weichen ab.' }] });
        const [fixture, root] = await render(Transfer);
        fixture.componentInstance.value.set({});
        await fixture.whenStable();

        await type(fixture, findInput(root, 'Debit'), '100');
        await type(fixture, findInput(root, 'Credit'), '90');
        expect(root.querySelector('ui-callout')?.textContent).toContain('Soll und Haben weichen ab.');
    });

    test('runs the rules only once every required field has a value, also one of its own without an input', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }] });
        const [fixture, root] = await render(Budget);
        fixture.componentInstance.value.set({});
        await fixture.whenStable();
        expect(errors).toEqual([]);
        expect(root.querySelector('ui-callout')).toBeNull();

        root.querySelector<HTMLButtonElement>('button[type="button"]')?.click();
        await fixture.whenStable();
        expect(root.querySelector('ui-callout')?.textContent).toContain('Plan at least two amounts.');
    });

    test('shows a problem of a rule that names a property at its field, and one of the server that no field shows above the buttons', async () => {
        const [fixture, root] = await render(ENTRY);
        fixture.componentInstance.value.set({ debit: 100, credit: 100 });
        await fixture.whenStable();

        await type(fixture, findInput(root, 'Debit'), '-5');
        const debit: HTMLInputElement = findInput(root, 'Debit');
        expect(document.getElementById(debit.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('Book no negative amounts.');
        // the problem at the field keeps the rule running, which doesn't find the problem of the entity at the same time
        await vi.waitFor(() => expect(root.querySelector('ui-callout')?.textContent).toContain('Debits and credits differ by -105.'));

        await type(fixture, debit, '100');
        fixture.componentInstance.problems.set([{ key: '', code: 'closed', message: 'The fiscal year is closed.' }]);
        await fixture.whenStable();
        expect(root.querySelector('ui-callout')?.textContent).toContain('The fiscal year is closed.');
        // any change may solve it
        await type(fixture, findInput(root, 'Credit'), '90');
        expect(root.querySelector('ui-callout')?.textContent).not.toContain('The fiscal year is closed.');
    });

    test('shows a locked field of an entity that exists read-only, without a problem of a rule at it, and submits', async () => {
        const [fixture, root] = await render(LockedCustomer, 'update');
        fixture.componentInstance.value.set({ name: 'pseudonym-4f2a', company: false, iban: 'D********************00', reference: 'K-1' });
        await fixture.whenStable();

        expect(findInput(root, 'Name').readOnly).toBe(true);
        expect(findInput(root, 'IBAN').readOnly).toBe(true);
        // a condition gets the mode of the form
        expect(findInput(root, 'Reference').readOnly).toBe(true);
        expect(root.textContent).not.toContain('Not a German IBAN.');
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(1);

        // the name of a company isn't locked
        fixture.componentInstance.value.set({ name: 'Acme GmbH', company: true, iban: 'D********************00', reference: 'K-1' });
        await fixture.whenStable();
        expect(findInput(root, 'Name').readOnly).toBe(false);
    });

    test('lets the user fill in a locked field of a new entity, which the rules check', async () => {
        const [fixture, root] = await render(LockedCustomer, 'create');
        fixture.componentInstance.value.set({ company: false });
        await fixture.whenStable();

        expect(findInput(root, 'Name').readOnly).toBe(false);
        expect(findInput(root, 'Reference').readOnly).toBe(false);
        await type(fixture, findInput(root, 'Name'), 'Ada Lovelace');
        await type(fixture, findInput(root, 'Reference'), 'K-2');
        await type(fixture, findInput(root, 'IBAN'), 'DE1234');
        await vi.waitFor(() => expect(root.textContent).toContain('Not a German IBAN.'));
    });

    test('draws a line between divided rows on every screen, and between others only where their fields stack', async () => {
        const [fixture, root] = await render(Rows);
        fixture.componentInstance.value.set(EntityUtilities.resolveDefaults(Rows, TestBed.inject(Injector)));
        await fixture.whenStable();
        const [divided, plain]: (boolean | undefined)[] = ['divided', 'plain'].map(key => root
            .querySelector(`[data-entity-form-key="${key}.1"]`)
            ?.classList.contains('sm:not-first-of-type:border-t-0'));
        expect([divided, plain]).toEqual([false, true]);
    });

    test('shows the objects of an array as rows of their fields, starting with the fewest it needs, and adds and removes them within its bounds', async () => {
        const [fixture, root] = await render(JournalEntry);
        fixture.componentInstance.value.set(EntityUtilities.resolveDefaults(JournalEntry, TestBed.inject(Injector)));
        await fixture.whenStable();
        expect(findInputs(root, 'Account')).toHaveLength(2);
        // the two lines an entry needs stay
        expect(findButton(root, 'Remove Lines 1').closest('[hidden]')).not.toBeNull();

        await type(fixture, findInputs(root, 'Debit')[1] ?? findInput(root, 'Debit'), '100');
        expect(fixture.componentInstance.value()).toEqual({ posted: false, lines: [{}, { debit: 100 }] });

        findButton(root, 'Add line').click();
        await fixture.whenStable();
        expect(findInputs(root, 'Account')).toHaveLength(3);
        expect(document.activeElement).toBe(findInputs(root, 'Account')[2]);
        // three lines at most
        expect(() => findButton(root, 'Add line')).toThrow();

        findButton(root, 'Remove Lines 1').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual({ posted: false, lines: [{ debit: 100 }, {}] });
        expect(document.activeElement).toBe(findButton(root, 'Add line'));
    });

    test('bounds the rows by a function in the injection context of the form, and shows the description as an info button', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: BANK_ACCOUNT_COUNT, useValue: 1 }] });
        const [fixture, root] = await render(BankRules);
        fixture.componentInstance.value.set({ rules: [] });
        await fixture.whenStable();
        const info: HTMLButtonElement | null = root.querySelector('legend button[aria-label="More information, Bank rules"]');
        expect(document.getElementById(info?.getAttribute('aria-describedby') ?? '')?.textContent).toBe('One rule per bank account.');

        findButton(root, 'Add rule').click();
        await fixture.whenStable();
        expect(findInputs(root, 'Bank account')).toHaveLength(1);
        // one rule per bank account
        expect(() => findButton(root, 'Add rule')).toThrow();
    });

    test('gives the callbacks of the fields of a row the values the array is in, and shows the summary of the array', async () => {
        const [fixture, root] = await render(JournalEntry);
        fixture.componentInstance.value.set({ posted: false, lines: [{ account: '1200', debit: 100 }, { account: '8400', credit: 100 }] });
        await fixture.whenStable();
        expect(findInputs(root, 'Debit').map(input => input.readOnly)).toEqual([false, false]);
        expect(root.querySelector('ui-data-list')?.textContent).toContain('Total debit');
        expect(root.querySelector('ui-data-list')?.textContent).toContain('100');

        fixture.componentInstance.value.update(value => ({ ...value, posted: true }));
        await fixture.whenStable();
        expect(findInputs(root, 'Debit').map(input => input.readOnly)).toEqual([true, true]);
    });

    test('shows a problem of the rule of a row at its field, and one of the server by its path, and doesn\'t submit with either', async () => {
        const [fixture, root] = await render(JournalEntry);
        fixture.componentInstance.value.set({ posted: false, lines: [{ account: '1200', debit: 100 }, { account: '8400', credit: 100 }] });
        await fixture.whenStable();
        const describedBy: (input: HTMLInputElement) => string | undefined = input => {
            return document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent?.trim();
        };

        await type(fixture, findInputs(root, 'Debit')[1] ?? findInput(root, 'Debit'), '50');
        await vi.waitFor(() => expect(describedBy(findInputs(root, 'Debit')[1] ?? findInput(root, 'Debit'))).toBe('Book either a debit or a credit.'));
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);

        await type(fixture, findInputs(root, 'Debit')[1] ?? findInput(root, 'Debit'), '');
        fixture.componentInstance.problems.set([{ key: 'lines.1.account', code: 'closed', message: 'The account is closed.' }]);
        await fixture.whenStable();
        expect(describedBy(findInputs(root, 'Account')[1] ?? findInput(root, 'Account'))).toBe('The account is closed.');
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(0);

        await type(fixture, findInputs(root, 'Account')[1] ?? findInput(root, 'Account'), '8401');
        root.querySelector('form')?.requestSubmit();
        await fixture.whenStable();
        expect(fixture.componentInstance.submits()).toBe(1);
        expect(fixture.componentInstance.value()).toEqual({ posted: false, lines: [{ account: '1200', debit: 100 }, { account: '8401', credit: 100 }] });
    });
});