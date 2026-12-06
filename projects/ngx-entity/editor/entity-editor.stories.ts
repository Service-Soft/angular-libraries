import { HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { Component, inject, Injectable, input, InputSignal } from '@angular/core';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { EntityAction, EntityService } from '@service-soft/ngx-entity/service';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { of } from 'rxjs';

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
        { label: 'Remind', run: () => undefined, enabled: invoice => invoice.sent === true && invoice.paid !== true }
    ];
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

// an invoice the user may not change: Close instead of Save and Cancel.
export const ReadOnly: Story = {
    render: () => ({ template: '<ngx-invoice-editor [readonly]="true" />', moduleMetadata: { imports: [InvoiceEditorComponent] } })
};