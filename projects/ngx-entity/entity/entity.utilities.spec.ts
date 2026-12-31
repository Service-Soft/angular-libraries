import { inject, Injectable, InjectionToken, Injector } from '@angular/core';
import { describe, expect, test } from 'vitest';

import { EntityProperty } from './entity-property.model';
import { EntityTextLabels } from './entity-text-labels.model';
import { EntityTextUtilities } from './entity-text.utilities';
import { EntityUtilities } from './entity.utilities';
import { Property } from './property.decorator';
import { ValidateCustom } from './validate-custom.decorator';

// what the functions of the properties run in, like the injector of a form.
const INJECTOR: Injector = Injector.create({ providers: [] });

enum TaskStatus {
    OPEN = 'open',
    DONE = 'done'
}

enum TaskPriority {
    LOW = 1,
    HIGH = 2
}

class BaseEntity {
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true })
    id!: string;
}

class Task extends BaseEntity {
    @Property.string({ displayName: 'Title', minLength: 3, position: { row: 1 } })
    title!: string;

    @Property.string({ displayName: 'Status', enum: TaskStatus, default: TaskStatus.OPEN })
    status!: TaskStatus;

    @Property.number({ displayName: 'Priority', displayStyle: 'slider', min: 1, max: 5, default: 3 })
    priority!: number;

    // the condition gets the task typed, from the class the decorator is in.
    @Property.boolean({ displayName: 'Archived', required: false, readonly: task => task.status === TaskStatus.DONE })
    archived?: boolean;

    @Property.date({ displayName: 'Created at', default: () => new Date(2026, 0, 1) })
    createdAt!: Date;
}

// declares a property of its parent again, which keeps its place.
class UrgentTask extends Task {
    @Property.number({ displayName: 'Urgency', min: 1, default: 5 })
    override priority: number = 5;
}

describe('Property and EntityUtilities', () => {
    test('resolve the properties of a class, those of the class it extends first, with every default set', () => {
        const properties: EntityProperty<Task>[] = EntityUtilities.resolveProperties(Task);

        expect(properties.map(property => property.key)).toEqual(['id', 'title', 'status', 'priority', 'archived', 'createdAt']);
        expect(properties[1]?.metadata).toEqual({
            type: 'string',
            displayName: 'Title',
            description: undefined,
            required: true,
            display: true,
            readonly: false,
            locked: false,
            omitForCreate: false,
            omitForUpdate: false,
            defaultWidths: [6, 6, 12],
            position: { row: 1 },
            default: undefined,
            displayStyle: 'line',
            format: undefined,
            minLength: 3,
            maxLength: undefined,
            regex: undefined,
            enum: undefined,
            enumLabels: {},
            options: undefined,
            restrictToOptions: false,
            password: false,
            confirmation: true,
            confirmationDisplayName: undefined,
            passwordStrength: true
        });
    });

    test('leave a password out of the json of the server, which holds its hash', () => {
        class Account {
            @Property.string({ displayName: 'Email', format: 'email' })
            email!: string;

            @Property.string({ displayName: 'Password', password: true })
            password!: string;
        }

        expect(EntityUtilities.resolveFromJson(Account, { email: 'jane@example.com', password: '$argon2id$…' })).toEqual({ email: 'jane@example.com' });
    });

    test('keep the place of a property a subclass declares again, with the metadata of the subclass', () => {
        const properties: EntityProperty<UrgentTask>[] = EntityUtilities.resolveProperties(UrgentTask);

        expect(properties.map(property => property.key)).toEqual(['id', 'title', 'status', 'priority', 'archived', 'createdAt']);
        expect(EntityUtilities.findProperty(UrgentTask, 'priority')?.metadata.displayName).toBe('Urgency');
        expect(EntityUtilities.findProperty(Task, 'priority')?.metadata.displayName).toBe('Priority');
    });

    test('find nothing for a property without a decorator', () => {
        expect(EntityUtilities.findProperty(Task, 'unknown')).toBeUndefined();
        expect(EntityUtilities.resolveProperties(class Plain {})).toEqual([]);
    });

    test('resolve a condition that is a boolean or depends on the entity', () => {
        const archived: EntityProperty<Task> | undefined = EntityUtilities.findProperty(Task, 'archived');
        const done: Task = { id: '1', title: 'Write', status: TaskStatus.DONE, priority: 1, createdAt: new Date() };

        expect(EntityUtilities.resolveCondition(archived?.metadata.required ?? true, done, INJECTOR)).toBe(false);
        expect(EntityUtilities.resolveCondition(archived?.metadata.readonly ?? false, done, INJECTOR)).toBe(true);
        expect(EntityUtilities.resolveCondition(archived?.metadata.readonly ?? false, { ...done, status: TaskStatus.OPEN }, INJECTOR))
            .toBe(false);
    });

    test('resolve a condition in the injection context of the injector, like one that asks the settings of the app', () => {
        const STRICT: InjectionToken<boolean> = new InjectionToken('STRICT');
        class Order {
            @Property.string({ displayName: 'Reference', required: () => inject(STRICT) })
            reference?: string;
        }
        const reference: EntityProperty<Order> | undefined = EntityUtilities.findProperty(Order, 'reference');
        const resolveRequired: (strict: boolean) => boolean = strict => EntityUtilities.resolveCondition(
            reference?.metadata.required ?? false,
            {},
            Injector.create({ providers: [{ provide: STRICT, useValue: strict }] })
        );

        expect(resolveRequired(true)).toBe(true);
        expect(resolveRequired(false)).toBe(false);
    });

    test('leave a boolean free to stay unchecked unless it says it must be checked', () => {
        class Signup {
            @Property.boolean({ displayName: 'Newsletter' })
            newsletter!: boolean;

            @Property.boolean({ displayName: 'I accept the terms', mustBeChecked: true })
            terms!: boolean;
        }

        expect(EntityUtilities.resolveProperties(Signup).map(({ metadata }) => metadata.type === 'boolean' && metadata.mustBeChecked))
            .toEqual([false, true]);
    });

    test('resolve a new entity with the defaults, creating a value from a function each time', () => {
        const first: Partial<Task> = EntityUtilities.resolveDefaults(Task, INJECTOR);
        const second: Partial<Task> = EntityUtilities.resolveDefaults(Task, INJECTOR);

        expect(first).toEqual({ status: TaskStatus.OPEN, priority: 3, archived: false, createdAt: new Date(2026, 0, 1) });
        expect(first.createdAt).not.toBe(second.createdAt);
    });

    test('resolve the changed values, a copied date with the same time counting as unchanged', () => {
        const original: Task = { id: '1', title: 'Write', status: TaskStatus.OPEN, priority: 3, createdAt: new Date(2026, 0, 1) };
        const current: Task = { ...original, title: 'Write the docs', createdAt: new Date(2026, 0, 1), archived: true };

        expect(EntityUtilities.resolveChanges(Task, original, current)).toEqual({ title: 'Write the docs', archived: true });
        expect(EntityUtilities.resolveChanges(Task, original, { ...original })).toEqual({});
    });

    test('resolve a value emptied again as unchanged, and one the user cleared as null, which json keeps', () => {
        class Address {
            @Property.string({ displayName: 'City' })
            city!: string;
        }
        class Contact {
            @Property.string({ displayName: 'Phone', required: false })
            phone?: string | null;

            @Property.object({ displayName: 'Address', cls: () => Address, required: false })
            address?: Address | null;
        }

        // the server has null for a missing value, where a field the user emptied holds nothing
        // eslint-disable-next-line unicorn/no-null -- what the server answers
        expect(EntityUtilities.resolveChanges(Contact, { phone: null, address: null }, {})).toEqual({});
        // eslint-disable-next-line unicorn/no-null -- what removes the values on the server
        expect(EntityUtilities.resolveChanges(Contact, { phone: '0151', address: { city: 'Berlin' } }, {})).toEqual({ phone: null, address: null });
    });

    test('get and change a value by its path, copying the objects on the way', () => {
        const customer: { name: string, address?: { city: string } } = { name: 'ACME', address: { city: 'Berlin' } };
        const changed: typeof customer = EntityUtilities.resolveWithValueAtPath(customer, 'address.city', 'Munich');

        expect(EntityUtilities.getValueAtPath(customer, 'address.city')).toBe('Berlin');
        expect(EntityUtilities.getValueAtPath({ name: 'ACME' }, 'address.city')).toBeUndefined();
        expect(changed).toEqual({ name: 'ACME', address: { city: 'Munich' } });
        expect(customer.address?.city).toBe('Berlin');
        expect(EntityUtilities.resolveWithValueAtPath({ name: 'ACME' }, 'address.city', 'Munich')).toEqual({ name: 'ACME', address: { city: 'Munich' } });
    });

    test('compare dates by their time, and arrays and plain objects by their values', () => {
        expect(EntityUtilities.isEqual(new Date(2026, 0, 1), new Date(2026, 0, 1))).toBe(true);
        expect(EntityUtilities.isEqual({ a: 1, b: [new Date(2026, 0, 1)] }, { b: [new Date(2026, 0, 1)], a: 1 })).toBe(true);
        expect(EntityUtilities.isEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
        expect(EntityUtilities.isEqual([1, 2], [2, 1])).toBe(false);
    });

    test('resolve the defaults and the dates of an inline object from its class', () => {
        class Period {
            @Property.date({ displayName: 'Starts', default: () => new Date(2026, 0, 1) })
            startsAt!: Date;
        }
        class Contract {
            @Property.object({ displayName: 'Period', cls: () => Period })
            period!: Period;
        }

        // json has the date as a string
        const period: Period = { startsAt: new Date() };
        Reflect.set(period, 'startsAt', '2026-01-01T00:00:00.000Z');

        class Extension {
            @Property.object({ displayName: 'Period', cls: () => Period, omitForCreate: true })
            period!: Period;
        }

        expect(EntityUtilities.resolveDefaults(Contract, INJECTOR)).toEqual({ period: { startsAt: new Date(2026, 0, 1) } });
        // the form that creates one leaves it out, so nothing of it is sent
        expect(EntityUtilities.resolveDefaults(Extension, INJECTOR)).toEqual({});
        expect(EntityUtilities.resolveFromJson(Contract, { period })).toEqual({ period: { startsAt: new Date('2026-01-01T00:00:00.000Z') } });
    });

    test('refuse a slider without a min, a max and a step that are numbers, as its ends and steps stay where they are', () => {
        expect(() => Property.number({ displayName: 'Rating', displayStyle: 'slider', min: 1 }))
            .toThrow('The slider "Rating" needs a min and a max that are numbers.');
        expect(() => Property.number({ displayName: 'Rating', displayStyle: 'slider', min: 1, max: () => 5 }))
            .toThrow('The slider "Rating" needs a min and a max that are numbers.');
        expect(() => Property.number({ displayName: 'Rating', displayStyle: 'slider', min: 1, max: 5, step: () => 1 }))
            .toThrow('The slider "Rating" needs a step that is a number.');
    });

    test('refuse a string that searches its options and has others as well, and restrict one that searches to its options', () => {
        expect(() => Property.string({ displayName: 'Invoice', options: ['a'], searchOptions: async () => await Promise.resolve([]) }))
            .toThrow('The field "Invoice" searches its options, so it has no options, loadOptions or enum.');

        class Payment {
            @Property.string({ displayName: 'Invoice', searchOptions: async () => await Promise.resolve([]) })
            invoiceId!: string;
        }

        expect(EntityUtilities.resolveProperties(Payment)[0].metadata).toMatchObject({ restrictToOptions: true });
    });

    test('refuse segments and cards without an enum, which would have nothing to choose from', () => {
        expect(() => Property.string({ displayName: 'Topic', displayStyle: 'segmented' })).toThrow('The segmented field "Topic" needs an enum.');
        expect(() => Property.number({ displayName: 'Plan', displayStyle: 'cards' })).toThrow('The cards field "Plan" needs an enum.');
        expect(() => Property.string({ displayName: 'Connection', displayStyle: 'dropdown' }))
            .toThrow('The dropdown field "Connection" needs options, loadOptions, searchOptions or an enum.');
    });

    test('name the members of an enum by their labels, the others by the value or the name of a number member', () => {
        expect(EntityUtilities.resolveEnumMembers(TaskStatus, { [TaskStatus.DONE]: 'Done' })).toEqual([
            { label: 'open', value: TaskStatus.OPEN },
            { label: 'Done', value: TaskStatus.DONE }
        ]);
        expect(EntityUtilities.resolveEnumMembers(TaskPriority, { [TaskPriority.HIGH]: 'High' })).toEqual([
            { label: 'LOW', value: TaskPriority.LOW },
            { label: 'High', value: TaskPriority.HIGH }
        ]);
    });

    test('show the members of an enum by their labels, also as the items of an array', () => {
        class Ticket {
            @Property.string({ displayName: 'Status', enum: TaskStatus, enumLabels: { [TaskStatus.DONE]: 'Done' } })
            status!: TaskStatus;

            @Property.array({ displayName: 'Priorities', items: { type: 'number', enum: TaskPriority, enumLabels: { [TaskPriority.LOW]: 'Low' } } })
            priorities!: TaskPriority[];
        }
        const labels: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };
        const ticket: Ticket = { status: TaskStatus.DONE, priorities: [TaskPriority.LOW, TaskPriority.HIGH] };

        expect(EntityUtilities.resolveProperties(Ticket).map(({ key, metadata }) => {
            return EntityTextUtilities.resolveText(metadata, Reflect.get(ticket, key), ticket, labels, 'en-US', INJECTOR);
        })).toEqual(['Done', 'Low, HIGH']);
    });

    test('compare a custom property by its isEqual to know whether it changed', () => {
        class Drawing {
            // a value of the field of its own, which counts as the same while its id is
            @Property.custom({
                displayName: 'Sketch',
                component: async () => await Promise.reject(new Error('Not shown.')),
                isEqual: (a, b) => findSketchId(a) === findSketchId(b)
            })
            sketch!: { id: string, strokes: number };
        }

        expect(EntityUtilities.resolveChanges(Drawing, { sketch: { id: 's1', strokes: 3 } }, { sketch: { id: 's1', strokes: 4 } })).toEqual({});
        expect(EntityUtilities.resolveChanges(Drawing, { sketch: { id: 's1', strokes: 3 } }, { sketch: { id: 's2', strokes: 3 } }))
            .toEqual({ sketch: { id: 's2', strokes: 3 } });
    });

    test('show a number by the label of its option, and one no option has in the locale', () => {
        class Plan {
            @Property.number({ displayName: 'Billed', options: plan => plan.trial === true ? [] : [{ label: 'Yearly', value: 12 }] })
            months!: number;

            @Property.boolean({ displayName: 'Trial' })
            trial!: boolean;
        }
        const [months] = EntityUtilities.resolveProperties(Plan);
        const labels: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };

        expect(EntityTextUtilities.resolveText(months.metadata, 12, { trial: false }, labels, 'en-US', INJECTOR)).toBe('Yearly');
        expect(EntityTextUtilities.resolveText(months.metadata, 1200, { trial: true }, labels, 'en-US', INJECTOR)).toBe('1,200');
    });

    test('show a string by the label of its option, a plain option and one no option has by itself', () => {
        class Mirror {
            @Property.string({ displayName: 'Connection', displayStyle: 'dropdown', options: [{ label: 'Nextcloud', value: 'c1' }, 'c2'] })
            connectionId!: string;
        }
        const [connectionId] = EntityUtilities.resolveProperties(Mirror);
        const labels: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };

        expect(['c1', 'c2', 'c3'].map(value => EntityTextUtilities.resolveText(connectionId.metadata, value, {}, labels, 'en-US', INJECTOR)))
            .toEqual(['Nextcloud', 'c2', 'c3']);
    });

    test('show a value of options that load by their labels, loaded where the injector says', async () => {
        const CONNECTIONS: InjectionToken<{ label: string, value: string }[]> = new InjectionToken('CONNECTIONS');
        class Mirror {
            @Property.string({ displayName: 'Connection', displayStyle: 'dropdown', loadOptions: async () => await Promise.resolve(inject(CONNECTIONS)) })
            connectionId!: string;

            @Property.array({ displayName: 'Mirrors', items: { type: 'string', loadOptions: async () => await Promise.resolve(inject(CONNECTIONS)) } })
            mirrorIds!: string[];

            @Property.string({ displayName: 'Folder' })
            folder!: string;
        }
        const [connectionId, mirrorIds, folder] = EntityUtilities.resolveProperties(Mirror);
        const labels: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };
        const injector: Injector = Injector.create({ providers: [{ provide: CONNECTIONS, useValue: [{ label: 'Nextcloud', value: 'c1' }] }] });

        expect(await EntityTextUtilities.resolveLoadedText(connectionId.metadata, 'c1', {}, labels, 'en-US', injector)).toBe('Nextcloud');
        expect(await EntityTextUtilities.resolveLoadedText(connectionId.metadata, 'c9', {}, labels, 'en-US', injector)).toBe('c9');
        expect(await EntityTextUtilities.resolveLoadedText(mirrorIds.metadata, ['c1', 'c9'], {}, labels, 'en-US', injector)).toBe('Nextcloud, c9');
        expect(await EntityTextUtilities.resolveLoadedText(folder.metadata, 'files', {}, labels, 'en-US', injector)).toBe('files');
    });

    test('resolve a oneOf as the shape it is: picked by the entity, or named by zibri\'s { shape, value }', () => {
        class Delivery {
            @Property.string({ displayName: 'Kind', default: 'day' })
            kind!: string;

            @Property.oneOf<Delivery>({
                displayName: 'When',
                required: false,
                shape: delivery => delivery.kind,
                shapes: { day: { type: 'date', default: () => new Date(2026, 0, 1) }, stay: { type: 'dateRange', required: true } }
            })
            when?: Date | { start: Date, end: Date };

            @Property.oneOf({
                displayName: 'Deadline',
                shapeLabels: { date: 'On a day' },
                shapes: { date: { type: 'date' }, note: { type: 'string', displayName: 'Note' } }
            })
            deadline!: { shape: 'date', value: Date } | { shape: 'note', value: string };
        }
        const [, when, deadline] = EntityUtilities.resolveProperties(Delivery);
        const labels: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };
        if (when.metadata.type !== 'oneOf' || deadline.metadata.type !== 'oneOf') {
            throw new TypeError('Not a oneOf.');
        }

        // a shape takes what its property sets, unless it sets it itself, and is named by its label next to the select
        expect([when.metadata.shapes['day'].required, when.metadata.shapes['stay'].required]).toEqual([false, true]);
        expect([deadline.metadata.shapes['date'].displayName, deadline.metadata.shapes['note'].displayName]).toEqual(['On a day', 'Note']);
        // the default of the shape the defaults pick
        expect(EntityUtilities.resolveDefaults(Delivery, INJECTOR)).toEqual({ kind: 'day', when: new Date(2026, 0, 1) });
        expect(EntityUtilities.resolveFromJson(Delivery, JSON.parse(
            '{ "kind": "stay", "when": { "start": "2026-01-01T00:00:00.000Z", "end": "2026-01-03T00:00:00.000Z" },'
            + ' "deadline": { "shape": "date", "value": "2026-01-05T00:00:00.000Z" } }'
        ) as Delivery)).toEqual({
            kind: 'stay',
            when: { start: new Date('2026-01-01T00:00:00.000Z'), end: new Date('2026-01-03T00:00:00.000Z') },
            deadline: { shape: 'date', value: new Date('2026-01-05T00:00:00.000Z') }
        });
        expect(EntityTextUtilities.resolveText(deadline.metadata, { shape: 'note', value: 'Before Easter' }, {}, labels, 'en-US', INJECTOR))
            .toBe('Before Easter');
        // a value of no shape shows nothing
        expect(EntityTextUtilities.resolveText(when.metadata, new Date(), { kind: 'week' }, labels, 'en-US', INJECTOR)).toBe('');
    });

    test('resolve the items of an array of oneOf items as the shapes zibri\'s { shape, value } names', () => {
        class Route {
            @Property.array({
                displayName: 'Stops',
                items: { type: 'oneOf', shapeLabels: { day: 'Day' }, shapes: { day: { type: 'date' }, count: { type: 'number' } } }
            })
            stops!: ({ shape: 'day', value: Date } | { shape: 'count', value: number })[];
        }
        const [stops] = EntityUtilities.resolveProperties(Route);
        if (stops.metadata.type !== 'array' || stops.metadata.items.type !== 'oneOf') {
            throw new TypeError('Not an array of oneOf items.');
        }
        const labels: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };

        // a shape is named by its label, else by the array
        expect([stops.metadata.items.shapes['day'].displayName, stops.metadata.items.shapes['count'].displayName]).toEqual(['Day', 'Stops']);
        expect(EntityUtilities.resolveFromJson(Route, JSON.parse(
            '{ "stops": [{ "shape": "day", "value": "2026-01-05T00:00:00.000Z" }, { "shape": "count", "value": 1200 }] }'
        ) as Route)).toEqual({ stops: [{ shape: 'day', value: new Date('2026-01-05T00:00:00.000Z') }, { shape: 'count', value: 1200 }] });
        // an item of no shape shows nothing
        expect(EntityTextUtilities.resolveText(stops.metadata, [{ shape: 'count', value: 1200 }, { shape: 'week', value: 2 }], {}, labels, 'en-US', INJECTOR))
            .toBe('1,200');
    });

    test('validate an entity by the rules of its class and of the classes it extends', () => {
        @ValidateCustom((entry: Entry) => entry.debit === entry.credit ? [] : [{ code: 'unbalanced', message: 'Debits and credits differ.' }])
        class Entry {
            @Property.number({ displayName: 'Debit' })
            debit!: number;

            @Property.number({ displayName: 'Credit' })
            credit!: number;
        }

        @ValidateCustom((entry: TaxedEntry) => entry.tax <= entry.debit ? [] : [{ property: 'tax', code: 'tooHigh', message: 'More tax than debit.' }])
        class TaxedEntry extends Entry {
            @Property.number({ displayName: 'Tax' })
            tax!: number;
        }

        expect(EntityUtilities.validateEntity(Entry, { debit: 10, credit: 10 }, INJECTOR)).toEqual([]);
        expect(EntityUtilities.validateEntity(TaxedEntry, { debit: 10, credit: 9, tax: 11 }, INJECTOR)).toEqual([
            { code: 'unbalanced', message: 'Debits and credits differ.' },
            { property: 'tax', code: 'tooHigh', message: 'More tax than debit.' }
        ]);
    });

    test('resolve a class for oneOf items, whose select picks the shape of the value', () => {
        class Route {
            @Property.array({
                displayName: 'Stops',
                items: { type: 'oneOf', shapeDisplayName: 'Stop by', shapes: { count: { type: 'number', default: 3 }, note: { type: 'string' } } }
            })
            stops!: ({ shape: 'count', value: number } | { shape: 'note', value: string })[];
        }
        const [stops] = EntityUtilities.resolveProperties(Route);
        if (stops.metadata.type !== 'array' || stops.metadata.items.type !== 'oneOf') {
            throw new TypeError('Not an array of oneOf items.');
        }
        const [shape, value] = EntityUtilities.resolveProperties(EntityUtilities.resolveOneOfItemClass(stops.metadata.items, 'Kind', 'Value'));

        expect(shape.metadata.type === 'string' && [shape.metadata.displayName, shape.metadata.enum]).toEqual(['Stop by', { count: 'count', note: 'note' }]);
        expect(value.metadata.type === 'oneOf' && EntityUtilities.resolveOneOfShape(value.metadata, 3, { shape: 'count' })?.name).toBe('count');
        // each call makes a class of its own
        expect(EntityUtilities.resolveOneOfItemClass(stops.metadata.items, 'Kind', 'Value'))
            .not.toBe(EntityUtilities.resolveOneOfItemClass(stops.metadata.items, 'Kind', 'Value'));
    });
});

// the id of a value of a custom field, which may be of any shape.
function findSketchId(value: unknown): unknown {
    return typeof value === 'object' && value != undefined ? Reflect.get(value, 'id') : undefined;
}

// a stand-in for the services, which only the fields use.
@Injectable({ providedIn: 'root' })
class TeamService {}

class Team {
    @Property.string({ displayName: 'Id' })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.date({ displayName: 'Founded' })
    foundedAt!: Date;

    @Property.oneToMany({ displayName: 'Tasks', target: () => TeamTask, inverseSide: 'team', service: () => TeamService, columns: ['title'] })
    tasks?: TeamTask[];
}

class TeamTask {
    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.string({ displayName: 'Team', format: 'uuid' })
    teamId!: string;

    @Property.manyToOne({ displayName: 'Team', target: () => Team, joinColumn: 'teamId', service: () => TeamService, label: 'name' })
    team?: Team;
}

describe('EntityUtilities with relations', () => {
    test('edit a relation to one entity through its joinColumn', () => {
        expect(EntityUtilities.resolveProperties(TeamTask).map(property => EntityUtilities.getValueKey(property))).toEqual(['title', 'teamId', 'teamId']);
    });

    test('never send a relation, as zibri takes its joinColumn instead', () => {
        const values: Partial<TeamTask> = { title: 'Write', teamId: 't1', team: { id: 't1', name: 'Docs', foundedAt: new Date() } };

        expect(EntityUtilities.resolveWritableValues(TeamTask, values)).toEqual({ title: 'Write', teamId: 't1' });
        expect(EntityUtilities.resolveChanges(TeamTask, values, { ...values, team: undefined })).toEqual({});
        expect(EntityUtilities.resolveWritableValues(Team, { id: 't1', name: 'Docs', tasks: [] })).toEqual({ id: 't1', name: 'Docs' });
    });

    test('resolve the dates of the entities the read included', () => {
        const team: Team = { id: 't1', name: 'Docs', foundedAt: new Date('2026-01-01T00:00:00.000Z'), tasks: [] };
        // as json has it
        Reflect.set(team, 'foundedAt', '2026-01-01T00:00:00.000Z');

        expect(EntityUtilities.resolveFromJson(TeamTask, { title: 'Write', teamId: 't1', team }).team?.foundedAt).toEqual(new Date('2026-01-01T00:00:00.000Z'));
    });

    test('make a relation to many never required', () => {
        expect(EntityUtilities.findProperty(Team, 'tasks')?.metadata.required).toBe(false);
    });
});