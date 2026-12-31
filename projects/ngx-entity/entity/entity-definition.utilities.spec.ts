import { Component, createEnvironmentInjector, EnvironmentInjector, Injectable, Injector, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ArrayPropertyDefinition,
    BasePropertyDefinition,
    BooleanPropertyDefinition,
    DatePropertyDefinition,
    EntityCallbacksUtilities,
    EntityCallbackSet,
    EntityDefinition,
    NumberPropertyDefinition,
    ObjectPropertyDefinition,
    OneOfPropertyDefinition,
    PropertyDefinition,
    StringPropertyDefinition,
    ToOnePropertyDefinition } from '@service-soft/entity-form-definitions';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { EntityService } from '@service-soft/ngx-entity/service';
import { FormComponent } from '@service-soft/ui/form';
import { describe, expect, test } from 'vitest';

import { EntityClass } from './entity-class.type';
import { EntityDefinitionUtilities } from './entity-definition.utilities';
import { EntityDefinitionsConfig } from './entity-definitions-config.model';
import { ENTITY_DEFINITIONS_CONFIG, provideEntityDefinitions } from './entity-definitions.provider';
import { EntityProperty } from './entity-property.model';
import { EntityUtilities } from './entity.utilities';
import { Property } from './property.decorator';

// the entity as the app shares it with the api, which the callbacks are typed with.
type Task = {
    title: string,
    done: boolean,
    dueDate?: Date,
    address: { city: string }
};

class Team {
    @Property.string({ displayName: 'Name' })
    name!: string;
}

@Injectable({ providedIn: 'root' })
class TeamService extends EntityService<Team> {
    readonly entity: EntityClass<Team> = Team;
    readonly baseUrl: string = '/api/teams';
}

const TASK_CALLBACKS: EntityCallbackSet = EntityCallbacksUtilities.define<Task>('Task', {
    dueDate: { required: task => task.done === true },
    title: { validate: title => title.startsWith('TODO') ? 'Say what to do.' : undefined }
});

// a payment of at most what is still open, with the invoice searched for what the user types.
type Payment = {
    open: number,
    amount: number,
    invoiceId: string
};

const PAYMENT_CALLBACKS: EntityCallbackSet = EntityCallbacksUtilities.define<Payment>('Payment', {
    amount: { max: payment => payment.open },
    invoiceId: { searchOptions: async search => await Promise.resolve([{ label: `Invoice ${search}`, value: search }]) }
});

const ADDRESS_CALLBACKS: EntityCallbackSet = EntityCallbacksUtilities.define<Task['address']>('Address', {
    city: { default: () => 'Berlin' }
});

const CONFIG: EntityDefinitionsConfig = {
    callbacks: [TASK_CALLBACKS, ADDRESS_CALLBACKS, PAYMENT_CALLBACKS],
    relations: { Team: { target: () => Team, service: () => TeamService } },
    components: {}
};

/**
 * The field of a color, which a custom property loads.
 */
@Component({ selector: 'app-color-field', template: '' })
class ColorFieldComponent {}

function base<S>(displayName: string): BasePropertyDefinition<S> {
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
        change: undefined
    };
}

function string(displayName: string, changes: Partial<StringPropertyDefinition> = {}): StringPropertyDefinition {
    return {
        ...base<string>(displayName),
        type: 'string',
        displayStyle: 'line',
        format: undefined,
        minLength: undefined,
        maxLength: undefined,
        regex: undefined,
        validate: undefined,
        enum: undefined,
        enumLabels: {},
        options: undefined,
        loadOptions: undefined,
        searchOptions: undefined,
        loadOptionsDependsOn: undefined,
        restrictToOptions: false,
        password: false,
        confirmation: true,
        confirmationDisplayName: undefined,
        passwordStrength: true,
        autocomplete: undefined,
        placeholder: undefined,
        ...changes
    };
}

const DONE: BooleanPropertyDefinition = {
    ...base<boolean>('Done'),
    required: false,
    type: 'boolean',
    displayStyle: undefined,
    mustBeChecked: false,
    trueLabel: undefined,
    falseLabel: undefined
};

const DUE_DATE: DatePropertyDefinition = {
    ...base<string>('Due date'),
    required: { callback: 'Task.dueDate.required' },
    type: 'date',
    displayStyle: 'date',
    after: '2026-01-01T00:00:00.000Z',
    before: undefined,
    filter: undefined,
    times: undefined,
    minTime: undefined,
    maxTime: undefined
};

const ADDRESS: ObjectPropertyDefinition = {
    ...base<object>('Address'),
    type: 'object',
    cls: { name: 'Address', properties: [{ key: 'city', definition: string('City', { default: { callback: 'Address.city.default' } }) }], validate: [] },
    displayStyle: 'inline',
    omit: [],
    options: undefined,
    loadOptions: undefined,
    loadOptionsDependsOn: undefined
};

const TEAM: ToOnePropertyDefinition = {
    ...base<never>('Team'),
    required: false,
    type: 'manyToOne',
    target: 'Team',
    joinColumn: 'teamId',
    label: 'name',
    filter: undefined,
    details: []
};

const TASK: EntityDefinition = {
    name: 'Task',
    validate: [],
    properties: [
        {
            key: 'title',
            definition: string('Title', { regex: { source: '^[a-z ]+$', flags: 'i' }, validate: { callback: 'Task.title.validate' } })
        },
        { key: 'done', definition: DONE },
        { key: 'dueDate', definition: DUE_DATE },
        { key: 'address', definition: ADDRESS },
        { key: 'team', definition: TEAM }
    ]
};

const AMOUNT: NumberPropertyDefinition = {
    ...base<number>('Amount'),
    type: 'number',
    displayStyle: 'line',
    format: 'number',
    min: 0.01,
    max: { callback: 'Payment.amount.max' },
    step: undefined,
    formatValue: undefined,
    enum: undefined,
    enumLabels: {},
    options: undefined,
    loadOptions: undefined,
    loadOptionsDependsOn: undefined,
    placeholder: undefined
};

const PAYMENT: EntityDefinition = {
    name: 'Payment',
    validate: [],
    properties: [
        { key: 'amount', definition: AMOUNT },
        { key: 'invoiceId', definition: string('Invoice', { searchOptions: { callback: 'Payment.invoiceId.searchOptions' }, restrictToOptions: true }) }
    ]
};

const WITHOUT_TEAM: EntityDefinition = { ...TASK, properties: TASK.properties.filter(property => property.key !== 'team') };

// as an api sends it: JSON leaves out what is undefined.
function send(definition: EntityDefinition): EntityDefinition {
    return JSON.parse(JSON.stringify(definition)) as EntityDefinition;
}

@Component({
    selector: 'ngx-host',
    template: '<ui-form><ngx-entity-form [entity]="entity()" mode="create" [(value)]="value" /></ui-form>',
    imports: [FormComponent, EntityFormComponent]
})
class HostComponent {
    // without the relation, whose field would search for teams at the api
    readonly entity: WritableSignal<EntityClass<object>> = signal(EntityDefinitionUtilities.resolveEntityClass(send(WITHOUT_TEAM), CONFIG));
    readonly value: WritableSignal<Partial<object>> = signal({});
}

function findProperty(entity: EntityClass<object>, key: string): EntityProperty<object> {
    const property: EntityProperty<object> | undefined = EntityUtilities.findProperty(entity, key);
    if (property == undefined) {
        throw new Error(`No property ${key}.`);
    }
    return property;
}

describe('EntityDefinitionUtilities', () => {
    test('resolves a class whose properties a form shows, with the callbacks of the app the definition references', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        const labels: string[] = [...root.querySelectorAll('label')].map(label => label.textContent.trim());
        expect(labels).toEqual(expect.arrayContaining([
            expect.stringContaining('Title'),
            expect.stringContaining('Done'),
            expect.stringContaining('Due date'),
            expect.stringContaining('City')
        ]));
        const entity: EntityClass<object> = fixture.componentInstance.entity();
        expect(entity.name).toBe('Task');
        // the nested object is a class of its own, which starts with the value of the callback its default references.
        const address: EntityProperty<object> = findProperty(entity, 'address');
        expect(address.metadata.type === 'object' && address.metadata.cls().name).toBe('Address');
        expect(address.metadata.type === 'object' && EntityUtilities.resolveDefaults(address.metadata.cls(), TestBed.inject(Injector))).toEqual({ city: 'Berlin' });
    });

    test('turns references into the callbacks, and what JSON holds into what the metadata takes', () => {
        const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(send(TASK), CONFIG);

        const dueDate: EntityProperty<object> = findProperty(entity, 'dueDate');
        expect(EntityUtilities.resolveCondition(dueDate.metadata.required, { done: true }, TestBed.inject(Injector))).toBe(true);
        expect(EntityUtilities.resolveCondition(dueDate.metadata.required, { done: false }, TestBed.inject(Injector))).toBe(false);
        expect(dueDate.metadata.type === 'date' && dueDate.metadata.after).toEqual(new Date('2026-01-01T00:00:00.000Z'));

        const title: EntityProperty<object> = findProperty(entity, 'title');
        expect(title.metadata.type === 'string' && title.metadata.regex).toEqual(/^[a-z ]+$/i);
        expect(title.metadata.type === 'string' && title.metadata.validate?.('TODO: call', {})).toBe('Say what to do.');

        const team: EntityProperty<object> = findProperty(entity, 'team');
        expect(team.metadata.type === 'manyToOne' && team.metadata.target()).toBe(Team);
        expect(team.metadata.type === 'manyToOne' && team.metadata.service()).toBe(TeamService);
    });

    test('turns a reference of the bound of a number and of the search of a string into their callbacks', async () => {
        const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(send(PAYMENT), CONFIG);

        const amount: EntityProperty<object> = findProperty(entity, 'amount');
        expect(amount.metadata.type === 'number' && amount.metadata.min).toBe(0.01);
        const max: unknown = amount.metadata.type === 'number' ? amount.metadata.max : undefined;
        expect(typeof max === 'function' && Reflect.apply(max, undefined, [{ open: 40 }])).toBe(40);

        const invoice: EntityProperty<object> = findProperty(entity, 'invoiceId');
        const search: unknown = invoice.metadata.type === 'string' ? invoice.metadata.searchOptions : undefined;
        expect(typeof search === 'function' && await Reflect.apply(search, undefined, ['2026-7', {}])).toEqual([{ label: 'Invoice 2026-7', value: '2026-7' }]);
    });

    test('turns the shapes of a oneOf into properties of their kinds, with the callbacks of each shape', () => {
        type Reachable = {
            kind?: string,
            contact: { shape: 'email', value: string } | { shape: 'phone', value: string },
            reachedAt: Date | string
        };
        const callbacks: EntityCallbackSet = EntityCallbacksUtilities.define<Reachable>('Reachable', {
            contact: { shapes: { phone: { validate: phone => phone.startsWith('+') ? undefined : 'Start with the country code.' } } },
            reachedAt: { shape: reachable => reachable.kind }
        });
        const oneOf: (displayName: string, changes: Partial<OneOfPropertyDefinition>) => OneOfPropertyDefinition = (displayName, changes) => ({
            ...base<unknown>(displayName),
            type: 'oneOf',
            shape: undefined,
            shapes: {},
            shapeDisplayName: undefined,
            shapeLabels: {},
            ...changes
        });
        const definition: EntityDefinition = {
            name: 'Reachable',
            validate: [],
            properties: [
                { key: 'kind', definition: string('Kind') },
                {
                    key: 'contact',
                    definition: oneOf('Contact', {
                        shapeLabels: { email: 'Email' },
                        shapes: { email: string('Email'), phone: string('Phone', { validate: { callback: 'Reachable.contact.shapes.phone.validate' } }) }
                    })
                },
                {
                    key: 'reachedAt',
                    definition: oneOf('Reached', {
                        shape: { callback: 'Reachable.reachedAt.shape' },
                        shapes: { day: { ...DUE_DATE, required: true }, note: string('Note') }
                    })
                }
            ]
        };
        const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(send(definition), { ...CONFIG, callbacks: [callbacks] });

        const contact: EntityProperty<object> = findProperty(entity, 'contact');
        expect(contact.metadata.type === 'oneOf' && contact.metadata.shapes['phone'].type === 'string'
            && contact.metadata.shapes['phone'].validate?.('030', {})).toBe('Start with the country code.');
        expect(contact.metadata.type === 'oneOf' && contact.metadata.shapeLabels).toEqual({ email: 'Email' });

        const reachedAt: EntityProperty<object> = findProperty(entity, 'reachedAt');
        expect(reachedAt.metadata.type === 'oneOf' && reachedAt.metadata.shape?.({ kind: 'day' })).toBe('day');
        expect(reachedAt.metadata.type === 'oneOf' && reachedAt.metadata.shapes['day'].type === 'date'
            && reachedAt.metadata.shapes['day'].after).toEqual(new Date('2026-01-01T00:00:00.000Z'));
    });

    test('takes the objects of an array as rows with the fewest items, and the most and its summary by their callbacks', () => {
        type Order = { lines: { quantity: number }[] };
        const callbacks: EntityCallbackSet = EntityCallbacksUtilities.define<Order>('Order', {
            lines: {
                maxItems: () => 10,
                summary: order => [{ label: 'Items', value: String((order.lines ?? []).reduce((sum, line) => sum + line.quantity, 0)) }]
            }
        });
        const lines: ArrayPropertyDefinition = {
            ...base<unknown[]>('Lines'),
            type: 'array',
            allowDuplicates: true,
            minItems: 1,
            maxItems: { callback: 'Order.lines.maxItems' },
            summary: { callback: 'Order.lines.summary' },
            items: {
                type: 'object',
                displayStyle: 'rows',
                divided: true,
                cls: { name: 'Line', properties: [{ key: 'quantity', definition: { ...AMOUNT, ...base<number>('Quantity'), max: undefined } }], validate: [] },
                columns: undefined,
                addLabel: 'Add line',
                addTitle: undefined,
                editTitle: undefined
            }
        };
        const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(
            { name: 'Order', properties: [{ key: 'lines', definition: lines }], validate: [] },
            { callbacks: [callbacks], relations: {}, components: {} }
        );

        const { metadata } = findProperty(entity, 'lines');
        expect(EntityUtilities.isRowsArray(metadata)).toBe(true);
        expect(metadata.type === 'array' && metadata.minItems).toBe(1);
        expect(metadata.type === 'array' && EntityUtilities.resolveNumberBound(metadata.maxItems, {}, TestBed.inject(Injector))).toBe(10);
        expect(metadata.type === 'array' && metadata.summary?.({ lines: [{ quantity: 2 }, { quantity: 3 }] })).toEqual([{ label: 'Items', value: '5' }]);
        // a new order starts with the one line it needs
        expect(EntityUtilities.resolveDefaults(entity, TestBed.inject(Injector))).toEqual({ lines: [{}] });
    });

    test('turns the shapes of oneOf items into properties of their kinds, with the callbacks of each shape', () => {
        type Reachable = { contacts: ({ shape: 'email', value: string } | { shape: 'phone', value: string })[] };
        const callbacks: EntityCallbackSet = EntityCallbacksUtilities.define<Reachable>('Reachable', {
            contacts: { items: { shapes: { phone: { validate: phone => phone.startsWith('+') ? undefined : 'Start with the country code.' } } } }
        });
        const contacts: ArrayPropertyDefinition = {
            ...base<unknown[]>('Contacts'),
            type: 'array',
            allowDuplicates: false,
            minItems: undefined,
            maxItems: undefined,
            summary: undefined,
            items: {
                type: 'oneOf',
                shapes: { email: string('Email'), phone: string('Phone', { validate: { callback: 'Reachable.contacts.items.shapes.phone.validate' } }) },
                shapeDisplayName: 'Contact by',
                shapeLabels: { email: 'Email' },
                addLabel: undefined,
                addTitle: undefined,
                editTitle: undefined
            }
        };
        const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(
            send({ name: 'Reachable', properties: [{ key: 'contacts', definition: contacts }], validate: [] }),
            { ...CONFIG, callbacks: [callbacks] }
        );

        const { metadata } = findProperty(entity, 'contacts');
        if (metadata.type !== 'array' || metadata.items.type !== 'oneOf' || metadata.items.shapes['phone'].type !== 'string') {
            throw new TypeError('Not an array of oneOf items.');
        }
        expect(metadata.items.shapes['phone'].validate?.('030', {})).toBe('Start with the country code.');
        expect([metadata.items.shapeDisplayName, metadata.items.shapeLabels]).toEqual(['Contact by', { email: 'Email' }]);
    });

    test('loads the component a custom field names from the components of the app', async () => {
        const color: PropertyDefinition = { ...base<unknown>('Color'), type: 'custom', component: 'color', data: ['red'], isEqual: undefined };
        const loader: () => Promise<typeof ColorFieldComponent> = async () => await Promise.resolve(ColorFieldComponent);
        const definition: EntityDefinition = { name: 'Palette', properties: [{ key: 'color', definition: color }], validate: [] };
        const entity: EntityClass<object> = EntityDefinitionUtilities.resolveEntityClass(send(definition), { ...CONFIG, components: { color: loader } });

        const { metadata } = findProperty(entity, 'color');
        if (metadata.type !== 'custom') {
            throw new TypeError('Not a custom property.');
        }
        expect(await metadata.component()).toBe(ColorFieldComponent);
        expect(metadata.data).toEqual(['red']);
        expect(() => EntityDefinitionUtilities.resolveEntityClass(send(definition), CONFIG))
            .toThrow('The custom field Palette.color names the component \'color\', which the app doesn\'t have. Did you forget to add it '
                + 'to provideEntityDefinitions({ components: { \'color\': async () => ... } })?');
    });

    test('says which callback the app is missing', () => {
        expect(() => EntityDefinitionUtilities.resolveEntityClass(send(TASK), { ...CONFIG, callbacks: [ADDRESS_CALLBACKS] }))
            .toThrow('The definition of Task.title references the callback \'Task.title.validate\', which the app doesn\'t have. '
                + 'Did you forget to add the callbacks of Task, defined with EntityCallbacksUtilities.define, to provideEntityDefinitions?');
    });

    test('says which entity of a relation the app is missing', () => {
        expect(() => EntityDefinitionUtilities.resolveEntityClass(send(TASK), { ...CONFIG, relations: {} }))
            .toThrow('The relation Task.team names the entity \'Team\', which the app doesn\'t have.');
    });

    test('refuses the callbacks of an entity added twice', () => {
        expect(() => EntityDefinitionUtilities.resolveEntityClass(send(TASK), { ...CONFIG, callbacks: [TASK_CALLBACKS, TASK_CALLBACKS] }))
            .toThrow('The callback \'Task.dueDate.required\' is registered twice.');
    });

    test('adds the callbacks and relations of a provider to those of the parent injector', () => {
        TestBed.configureTestingModule({ providers: [provideEntityDefinitions({ callbacks: [TASK_CALLBACKS] })] });
        const child: EnvironmentInjector = createEnvironmentInjector(
            [provideEntityDefinitions({ callbacks: [ADDRESS_CALLBACKS], relations: CONFIG.relations })],
            TestBed.inject(EnvironmentInjector)
        );

        expect(child.get(ENTITY_DEFINITIONS_CONFIG)).toEqual({ ...CONFIG, callbacks: [TASK_CALLBACKS, ADDRESS_CALLBACKS] });
        expect(TestBed.inject(ENTITY_DEFINITIONS_CONFIG)).toEqual({ callbacks: [TASK_CALLBACKS], relations: {}, components: {} });
    });
});