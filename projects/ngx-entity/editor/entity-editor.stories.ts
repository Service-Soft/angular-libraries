import { HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { afterNextRender, Component, inject, Injectable, input, InputSignal, signal, WritableSignal } from '@angular/core';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityClass, formAction, Property } from '@service-soft/ngx-entity/entity';
import { EntityAction, EntityService } from '@service-soft/ngx-entity/service';
import { ButtonComponent } from '@service-soft/ui/button';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { of } from 'rxjs';
import { DomTestingUtilities } from 'testing/dom';

import { EntityEditorComponent } from './entity-editor.component';

class Customer {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Email', format: 'email' })
    email!: string;

    @Property.string({ displayName: 'City' })
    city!: string;
}

@Injectable({ providedIn: 'root' })
class CustomerService extends EntityService<Customer> {
    readonly entity: EntityClass<Customer> = Customer;
    readonly baseUrl: string = '/api/customers';
}

// the fields of ngx-material-entity that came back: the details of a relation, a boolean as a select, a slider with a
// text of its own and a date that only takes workdays.
class Invoice {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Number' })
    number!: string;

    @Property.string({ displayName: 'Customer', format: 'uuid' })
    customerId!: string;

    @Property.manyToOne({
        displayName: 'Customer',
        target: () => Customer,
        joinColumn: 'customerId',
        service: () => CustomerService,
        label: 'name',
        details: ['email', 'city']
    })
    customer?: Customer;

    @Property.boolean({ displayName: 'Payment', displayStyle: 'dropdown', trueLabel: 'Paid', falseLabel: 'Open' })
    paid!: boolean;

    // set by the server once the invoice was sent, which the actions depend on.
    @Property.boolean({ displayName: 'Sent', readonly: true })
    sent!: boolean;

    @Property.number({
        displayName: 'Discount',
        displayStyle: 'slider',
        min: 0,
        max: 30,
        step: 5,
        formatValue: discount => `${discount} %`
    })
    discount!: number;

    @Property.date({ displayName: 'Due', filter: day => day.getDay() !== 0 && day.getDay() !== 6 })
    dueAt!: Date;

    @Property.string({ displayName: 'Notes', displayStyle: 'textarea', required: false, defaultWidths: [12, 12, 12] })
    notes?: string;
}

@Injectable({ providedIn: 'root' })
class InvoiceService extends EntityService<Invoice> {
    readonly entity: EntityClass<Invoice> = Invoice;
    readonly baseUrl: string = '/api/invoices';
}

const ACME: Customer = { id: 'c1', name: 'ACME', email: 'billing@acme.example', city: 'Berlin' };
const CUSTOMERS: Customer[] = [ACME, { id: 'c2', name: 'Atlas', email: 'office@atlas.example', city: 'Hamburg' }];

const INVOICE: Invoice = {
    id: 'i1',
    number: '2026-0042',
    customerId: ACME.id,
    customer: ACME,
    paid: false,
    sent: false,
    discount: 10,
    dueAt: new Date(2026, 11, 15),
    notes: 'Second part of the website.'
};

// answers like the CrudControllers of zibri: the customers to search, and the invoice that was saved.
const backend: HttpInterceptorFn = request => {
    if (request.url.startsWith('/api/customers')) {
        const id: string | undefined = request.url.split('/')[3];
        const body: object = id == undefined
            ? { items: CUSTOMERS, totalAmount: CUSTOMERS.length }
            : CUSTOMERS.find(customer => customer.id === id) ?? {};
        return of(new HttpResponse({ status: 200, body }));
    }
    return of(new HttpResponse({ status: 200, body: { ...INVOICE, ...typeof request.body === 'object' ? request.body : {} } }));
};

// the values cancelling an invoice asks for, like the body of the request of an api.
class Cancellation {
    @Property.date({ displayName: 'Cancelled on' })
    cancelledAt!: Date;

    @Property.string({ displayName: 'Reason', displayStyle: 'textarea', minLength: 3, defaultWidths: [12, 12, 12] })
    reason!: string;
}

const CANCEL_INVOICE: EntityAction<Invoice> = formAction({
    label: 'Cancel invoice',
    form: {
        entity: () => Cancellation,
        paragraphs: ['A credit note with the reason goes to the customer.'],
        values: invoice => ({ reason: `Invoice ${invoice.number} was sent twice.` })
    },
    run: () => undefined
});

@Component({
    selector: 'ngx-invoice-editor',
    template: `
        <ngx-entity-editor [service]="service" [entity]="invoice" title="Invoice 2026-0042" [readonly]="readonly()"
            [canDelete]="true" [actions]="actions" />
    `,
    imports: [EntityEditorComponent]
})
class InvoiceEditorComponent {
    readonly readonly: InputSignal<boolean> = input(false);
    readonly service: InvoiceService = inject(InvoiceService);
    readonly invoice: Invoice = INVOICE;
    readonly actions: EntityAction<Invoice>[] = [
        // until it is sent, after which a reminder goes out while it is open.
        {
            label: 'Send',
            run: () => undefined,
            enabled: invoice => invoice.sent !== true,
            confirm: {
                title: 'Send this invoice?',
                paragraphs: ['ACME gets it by email.'],
                confirmation: 'I checked the amounts'
            }
        },
        { label: 'Remind', run: () => undefined, enabled: invoice => invoice.sent === true && invoice.paid !== true },
        CANCEL_INVOICE
    ];
}

// the invoice as someone else saved it meanwhile: another number and notes, and the other customer.
const SAVED_MEANWHILE: Invoice = {
    ...INVOICE,
    number: '2026-0043',
    customerId: 'c2',
    customer: CUSTOMERS[1],
    notes: 'First part of the website.'
};

// an editor that gets the invoice again when it changes on the server, like a page that listens for changes. The
// button stands in for someone else saving it.
@Component({
    selector: 'ngx-invoice-changed-meanwhile',
    template: `
        <button ui-button type="button" variant="text" class="mb-4" (click)="invoice.set(savedMeanwhile)">
            Simulate a save by someone else
        </button>
        <ngx-entity-editor [service]="service" [entity]="invoice()" title="Invoice 2026-0042" />
    `,
    imports: [EntityEditorComponent, ButtonComponent]
})
class InvoiceChangedMeanwhileComponent {
    readonly service: InvoiceService = inject(InvoiceService);
    readonly invoice: WritableSignal<Invoice> = signal(INVOICE);
    readonly savedMeanwhile: Invoice = SAVED_MEANWHILE;
}

// changes a value like typing does.
function typeInto(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
    element.value = value;
    element.dispatchEvent(new Event('input'));
}

// opens the form of the action right away, as choosing it in the menu does.
@Component({
    selector: 'ngx-cancel-invoice',
    template: '',
    providers: [EntityActionService]
})
class CancelInvoiceComponent {
    private readonly actionService: EntityActionService = inject(EntityActionService);

    constructor() {
        afterNextRender(() => void this.actionService.run(CANCEL_INVOICE, INVOICE));
    }
}

const meta: Meta<EntityEditorComponent<Invoice>> = {
    title: 'Entity/Editor',
    component: EntityEditorComponent,
    decorators: [applicationConfig({ providers: [provideHttpClient(withInterceptors([backend]))] })]
};
export default meta;

type Story = StoryObj<EntityEditorComponent<Invoice>>;

// the actions in the menu at the heading, Delete on the left, apart from Save. Send asks first, with a checkbox to check;
// Remind is disabled until the invoice is sent.
export const WithActions: Story = {
    render: () => ({ template: '<ngx-invoice-editor />', moduleMetadata: { imports: [InvoiceEditorComponent] } })
};

// the form of an action, whose submit button is the action: Cancel invoice asks for the date and the reason first.
export const ActionWithForm: Story = {
    render: () => ({ template: '<ngx-cancel-invoice />', moduleMetadata: { imports: [CancelInvoiceComponent] } })
};

// someone else saved the invoice while the user changed its number and notes: the customer shows the one saved, the
// number and the notes keep what the user typed, and say what was saved meanwhile, with a button that takes it.
export const ChangedMeanwhile: Story = {
    render: () => ({
        template: '<ngx-invoice-changed-meanwhile />',
        moduleMetadata: { imports: [InvoiceChangedMeanwhileComponent] }
    }),
    play: async ({ canvasElement }) => {
        typeInto(await DomTestingUtilities.waitForElement<HTMLInputElement>(canvasElement, 'input[name="number"]'), '2026-0050');
        typeInto(await DomTestingUtilities.waitForElement(canvasElement, 'textarea[name="notes"]'), 'Second and last part.');
        DomTestingUtilities.findButton(canvasElement, 'Simulate a save by someone else').click();
        await DomTestingUtilities.waitForElement(canvasElement, 'p', 'Someone else changed this meanwhile to: First part of the website.');
    }
};

// an invoice the user may not change: Close instead of Save and Cancel.
export const ReadOnly: Story = {
    render: () => ({ template: '<ngx-invoice-editor [readonly]="true" />', moduleMetadata: { imports: [InvoiceEditorComponent] } })
};