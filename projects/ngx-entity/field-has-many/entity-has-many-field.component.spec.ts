// the DialogService renders the dialogs into the body, so the tests find them there.
import { HttpInterceptorFn, HttpRequest, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { Component, inject, Injectable, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { provideEntityFields } from '@service-soft/ngx-entity/field';
import { EntityService } from '@service-soft/ngx-entity/service';
import { of } from 'rxjs';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { PaginationResult } from 'zibri-contract';

import { EntityHasManyFieldComponent } from './entity-has-many-field.component';

class Invoice {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Number' })
    number!: string;

    @Property.boolean({ displayName: 'Issued', default: false })
    issued!: boolean;

    @Property.string({ displayName: 'Customer', format: 'uuid' })
    customerId!: string;

    @Property.manyToOne({ displayName: 'Customer', target: () => Customer, joinColumn: 'customerId', service: () => CustomerService, label: 'name' })
    customer?: Customer;
}

class Customer {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    // an issued invoice is kept as it is, and only sent
    @Property.oneToMany({
        displayName: 'Invoices',
        target: () => Invoice,
        inverseSide: 'customer',
        service: () => InvoiceService,
        // the state as a word of its own rather than the checkbox of the boolean
        columns: ['number', { key: 'issued', label: 'State', value: invoice => invoice.issued ? 'Issued' : 'Draft' }],
        // a user who may not write invoices only reads them
        canCreate: () => inject(PermissionService).mayWrite,
        canUpdate: invoice => invoice.issued !== true && inject(PermissionService).mayWrite,
        canDelete: invoice => invoice.issued !== true && inject(PermissionService).mayWrite,
        actions: () => [
            { label: 'Send', run: invoice => inject(SendingService).send(invoice), enabled: invoice => invoice.issued === true },
            // issuing changes the invoice, which the dialog then shows as issued, and cancelling adds a credit note
            { label: 'Issue', run: invoice => inject(SendingService).issue(invoice), enabled: invoice => invoice.issued !== true, after: 'reload' },
            { label: 'Cancel invoice', run: invoice => inject(SendingService).cancel(invoice), enabled: invoice => invoice.issued === true, after: 'close' }
        ]
    })
    invoices?: Invoice[];
}

type CustomerFilter = { name: 'iLike' };

@Injectable({ providedIn: 'root' })
class CustomerService extends EntityService<Customer, CustomerFilter> {
    readonly entity: EntityClass<Customer> = Customer;
    readonly baseUrl: string = '/api/customers';
    override readonly filter: CustomerFilter = { name: 'iLike' };
}

type InvoiceFilter = { customerId: 'equals' };

@Injectable({ providedIn: 'root' })
class InvoiceService extends EntityService<Invoice, InvoiceFilter> {
    readonly entity: EntityClass<Invoice> = Invoice;
    readonly baseUrl: string = '/api/invoices';
    override readonly filter: InvoiceFilter = { customerId: 'equals' };
}

const CUSTOMER: Customer = { id: 'customer-1', name: 'Muster Handel' };

const INVOICES: Invoice[] = [
    { id: 'invoice-1', number: '2026-0001', issued: true, customerId: 'customer-1' },
    { id: 'invoice-2', number: 'TEMP-0002', issued: false, customerId: 'customer-1' }
];

// the invoices of the backend, which the actions change, as each test starts them.
let invoices: Invoice[] = structuredClone(INVOICES);

// the requests the backend got, as each test starts them: the method and the url.
let requests: string[] = [];

/**
 * Whether the user may write invoices, like the permissions of an app a condition of a relation asks.
 */
@Injectable({ providedIn: 'root' })
class PermissionService {
    mayWrite: boolean = true;
}

/**
 * Sends, issues and cancels the invoices of the backend, like a service of the app an action of a relation injects.
 */
@Injectable({ providedIn: 'root' })
class SendingService {
    readonly sent: string[] = [];

    send(invoice: Invoice): void {
        this.sent.push(invoice.number);
    }

    issue(invoice: Invoice): void {
        invoices = invoices.map(other => other.id === invoice.id ? { ...other, number: '2026-0002', issued: true } : other);
    }

    cancel(invoice: Invoice): void {
        invoices.push({ id: 'invoice-3', number: '2026-0003', issued: true, customerId: invoice.customerId });
    }
}

// answers like the CrudControllers of zibri: a page of the invoices of the customer, an invoice or the customer by its id.
function answer(request: HttpRequest<unknown>): PaginationResult<Invoice> | Invoice | Customer | undefined {
    const [, , table, id] = request.url.split('/');
    if (table === 'customers') {
        return CUSTOMER;
    }
    if (id != undefined) {
        return invoices.find(invoice => invoice.id === id);
    }
    const filter: Record<string, unknown> = JSON.parse(request.params.get('filter') ?? '{}') as Record<string, unknown>;
    const items: Invoice[] = invoices.filter(invoice => invoice.customerId === filter['customerId']);
    return { items, totalAmount: items.length };
}

const backend: HttpInterceptorFn = request => {
    requests.push(`${request.method} ${request.url}`);
    return of(new HttpResponse({ status: 200, body: answer(request) }));
};

@Component({
    selector: 'ngx-host',
    template: '<ngx-entity-editor [service]="service" [entity]="customer" title="Edit customer" [readonly]="readonly()" />',
    imports: [EntityEditorComponent]
})
class HostComponent {
    readonly readonly: InputSignal<boolean> = input(false);
    readonly service: CustomerService = inject(CustomerService);
    readonly customer: Customer = CUSTOMER;
}

async function render(readonly: boolean = false, mayWrite: boolean = true): Promise<HTMLElement> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(withInterceptors([backend])),
            provideEntityFields({ hasMany: async () => await Promise.resolve(EntityHasManyFieldComponent) })
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('readonly', readonly);
    TestBed.inject(PermissionService).mayWrite = mayWrite;
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    // the field loads its component, then its table the invoices of the customer.
    await vi.waitFor(async () => {
        await fixture.whenStable();
        expect(root.querySelector('tbody')?.textContent).toContain('TEMP-0002');
    });
    return root;
}

function findDialog(): HTMLDialogElement {
    const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
    if (dialog == undefined) {
        throw new Error('No dialog is open.');
    }
    return dialog;
}

// the buttons with a text, not the icons of the fields
function findButtonTexts(root: ParentNode): string[] {
    return [...root.querySelectorAll('button')].map(button => button.textContent.trim()).filter(text => text !== '');
}

async function open(root: HTMLElement, number: string): Promise<HTMLDialogElement> {
    [...root.querySelectorAll<HTMLButtonElement>('tbody button')].find(button => button.textContent.trim() === number)?.click();
    return await vi.waitFor(() => {
        TestBed.tick();
        const dialog: HTMLDialogElement = findDialog();
        if (FormTestingUtilities.findLabelledInput(dialog, 'Number') == undefined) {
            throw new Error('The form has no number field yet.');
        }
        return dialog;
    });
}

describe('EntityHasManyFieldComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
        TestBed.inject(SendingService).sent.length = 0;
        invoices = structuredClone(INVOICES);
        requests = [];
    });

    test('shows a column with a label and a text of its own', async () => {
        const root: HTMLElement = await render();

        expect([...root.querySelectorAll('thead th')].map(cell => cell.textContent.trim())).toEqual(expect.arrayContaining(['Number', 'State']));
        // each cell names its column as well, for a small screen
        const [issued, draft] = [...root.querySelectorAll('tbody tr')].map(row => row.textContent);
        expect(issued).toContain('Issued');
        expect(draft).toContain('Draft');
    });

    test('deletes only the other entities canDelete allows, in their rows and their dialogs, and opens those canUpdate refuses read-only', async () => {
        const root: HTMLElement = await render();

        expect(findButtonTexts(root)).toContain('Create');
        expect([...root.querySelectorAll('tbody button[aria-label^="Delete"]')].map(button => button.getAttribute('aria-label')))
            .toEqual(['Delete TEMP-0002']);
        const issued: HTMLDialogElement = await open(root, '2026-0001');
        expect(FormTestingUtilities.findLabelledInput(issued, 'Number')?.readOnly).toBe(true);
        expect(findButtonTexts(issued)).not.toContain('Delete');
        FormTestingUtilities.click(issued, 'Close');
        const draft: HTMLDialogElement = await open(root, 'TEMP-0002');
        expect(findButtonTexts(draft)).toContain('Delete');
    });

    test('creates, changes and deletes nothing the conditions refuse in the injection context of the field, like a user who may only read', async () => {
        const root: HTMLElement = await render(false, false);

        expect(findButtonTexts(root)).not.toContain('Create');
        expect(root.querySelector('button[aria-label="Delete TEMP-0002"]')).toBeNull();
        const draft: HTMLDialogElement = await open(root, 'TEMP-0002');
        expect(FormTestingUtilities.findLabelledInput(draft, 'Number')?.readOnly).toBe(true);
    });

    test('shows the actions the property makes in the injection context of the field, which run with the other entity', async () => {
        const root: HTMLElement = await render();

        const issued: HTMLDialogElement = await open(root, '2026-0001');
        expect(findButtonTexts(issued)).toContain('Send');
        FormTestingUtilities.click(issued, 'Send');

        await vi.waitFor(() => expect(TestBed.inject(SendingService).sent).toEqual(['2026-0001']));
    });

    test('shows the other entity as the server has it after an action that reloads it, asking again what may be done', async () => {
        const root: HTMLElement = await render();

        const draft: HTMLDialogElement = await open(root, 'TEMP-0002');
        expect(findButtonTexts(draft)).toContain('Delete');
        FormTestingUtilities.click(draft, 'Issue');

        await vi.waitFor(() => expect(FormTestingUtilities.findLabelledInput(draft, 'Number')?.value).toBe('2026-0002'));
        expect(FormTestingUtilities.findLabelledInput(draft, 'Number')?.readOnly).toBe(true);
        expect(findButtonTexts(draft)).not.toContain('Delete');
    });

    test('closes the dialog after an action that closes it, and loads the other entities again', async () => {
        const root: HTMLElement = await render();

        const issued: HTMLDialogElement = await open(root, '2026-0001');
        FormTestingUtilities.click(issued, 'Cancel invoice');

        await vi.waitFor(() => {
            TestBed.tick();
            expect(issued.open).toBe(false);
            expect(root.querySelector('tbody')?.textContent).toContain('2026-0003');
        });
    });

    test('lets the dialog of its entity close with it loaded again once it deleted another entity, also on cancel', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([backend])),
                provideEntityFields({ hasMany: async () => await Promise.resolve(EntityHasManyFieldComponent) })
            ]
        });
        // the table in the dialog scrolls in a region that observes its size, like in a browser
        onTestFinished(ResizeObserverTestingUtilities.addResizeObservers());
        // like a table of customers, which loads its page again when the dialog answers with the customer
        const closed: Promise<Customer | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(CustomerService), CUSTOMER);
        const dialog: HTMLDialogElement = await vi.waitFor(() => {
            TestBed.tick();
            const found: HTMLDialogElement = findDialog();
            expect(found.querySelector('tbody')?.textContent).toContain('TEMP-0002');
            return found;
        });

        dialog.querySelector<HTMLButtonElement>('button[aria-label="Delete TEMP-0002"]')?.click();
        await vi.waitFor(() => {
            TestBed.tick();
            FormTestingUtilities.click(findDialog(), 'Delete');
        });
        await vi.waitFor(() => expect(requests).toContain('DELETE /api/invoices/invoice-2'));
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findDialog()).toBe(dialog);
        });
        FormTestingUtilities.click(dialog, 'Cancel');

        expect(await closed).toEqual(CUSTOMER);
        expect(requests).toContain('GET /api/customers/customer-1');
    });

    test('has no actions and deletes nothing in a read-only form', async () => {
        const root: HTMLElement = await render(true);

        expect(root.querySelector('button[aria-label="Delete TEMP-0002"]')).toBeNull();
        const draft: HTMLDialogElement = await open(root, 'TEMP-0002');
        expect(findButtonTexts(draft)).not.toContain('Send');
        expect(FormTestingUtilities.findLabelledInput(draft, 'Number')?.readOnly).toBe(true);
    });
});