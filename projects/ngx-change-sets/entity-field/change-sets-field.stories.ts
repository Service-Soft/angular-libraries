import { HttpInterceptorFn, HttpRequest, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, Component, inject, input, InputSignal, Service } from '@angular/core';
import { ChangeSetService, provideChangeSetService } from '@service-soft/ngx-change-sets/change-sets';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { of } from 'rxjs';
import { ChangeSet, ChangeSetEntity, ChangeSetType, ResetChangeSetResult } from 'zibri-contract';

import { ChangeSetsFieldData } from './change-sets-field-data.model';
import { ChangeSetsFieldComponent } from './change-sets-field.component';

class Customer {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.string({ displayName: 'Email', format: 'email' })
    email!: string;

    @Property.custom({
        displayName: 'History',
        component: async () => await Promise.resolve(ChangeSetsFieldComponent),
        data: { changeSetsApiBaseUrl: '/api/customers' } satisfies ChangeSetsFieldData,
        position: { tab: 'last', tabName: 'History' }
    })
    changeSets?: ChangeSet[];
}

@Service()
class CustomerService extends EntityService<Customer> {
    readonly entity: EntityClass<Customer> = Customer;
    readonly baseUrl: string = '/api/customers';
}

@Service({ autoProvided: false })
class StoryChangeSetService extends ChangeSetService {
    override openCreatedBy(): void {}
}

function createChangeSet(id: string, type: ChangeSetType, createdAt: string, previousName: string | undefined, name: string): ChangeSet {
    return {
        id,
        type,
        createdAt: String(BigInt(new Date(createdAt).getTime()) * 1_000_000n),
        changeSetEntityId: 'customer-1',
        changes: [{ id: `${id}-0`, changeSetId: id, key: 'name', previousValue: previousName, newValue: name }]
    };
}

const CREATED: ChangeSet = createChangeSet('1', ChangeSetType.CREATE, '2026-10-01T09:00:00', undefined, 'ACME');

const CUSTOMER: Customer & ChangeSetEntity = {
    id: 'customer-1',
    name: 'ACME Inc.',
    email: 'mail@acme.example',
    changeSets: [CREATED, createChangeSet('2', ChangeSetType.UPDATE, '2026-10-02T09:00:00', 'ACME', 'ACME Inc.')]
};

// the customer after undoing the renaming, which every undo answers here.
const UNDONE: Customer & ChangeSetEntity = {
    ...CUSTOMER,
    name: 'ACME',
    changeSets: [CREATED, createChangeSet('3', ChangeSetType.RESET, '2026-10-03T09:00:00', 'ACME Inc.', 'ACME')]
};

// answers like the routes of a zibri api for customers and their change sets.
function answer(request: HttpRequest<unknown>): object {
    if (request.url.endsWith('/reset')) {
        const result: ResetChangeSetResult<Customer & ChangeSetEntity> = { entity: UNDONE, changedValues: { name: 'ACME' } };
        return result;
    }
    if (request.url.endsWith('/rollback')) {
        return UNDONE;
    }
    // a create or a change
    return { ...CUSTOMER, ...typeof request.body === 'object' ? request.body : {} };
}

const backend: HttpInterceptorFn = request => of(new HttpResponse({ status: 200, body: answer(request) }));

// a component with the service, which the template of a story doesn't have.
@Component({
    selector: 'ngx-customer-editor',
    template: '<ngx-entity-editor class="max-w-3xl" [service]="customerService" [entity]="customer()" />',
    imports: [EntityEditorComponent]
})
class CustomerEditorComponent {
    protected readonly customerService: CustomerService = inject(CustomerService);

    readonly customer: InputSignal<Customer | undefined> = input<Customer>();
}

const providers: ApplicationConfig['providers'] = [
    provideHttpClient(withInterceptors([backend])),
    provideChangeSetService(StoryChangeSetService)
];

const meta: Meta<ChangeSetsFieldComponent> = {
    title: 'Change sets/In an entity form',
    component: ChangeSetsFieldComponent,
    decorators: [applicationConfig({ providers })]
};
export default meta;

type Story = StoryObj<ChangeSetsFieldComponent>;

// the change sets on the last tab, whose undoing shows in every field.
export const Existing: Story = {
    render: () => ({
        props: { customer: CUSTOMER },
        template: '<ngx-customer-editor [customer]="customer" />',
        moduleMetadata: { imports: [CustomerEditorComponent] }
    })
};

// a new entity, which has no change sets yet.
export const New: Story = {
    render: () => ({ template: '<ngx-customer-editor />', moduleMetadata: { imports: [CustomerEditorComponent] } })
};