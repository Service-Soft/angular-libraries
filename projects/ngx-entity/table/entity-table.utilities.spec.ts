import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { inject, Injectable, InjectionToken, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EntityClass, EntityProperty, EntityTextLabels, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { InputOption } from '@service-soft/ui/input';
import { TableColumn } from '@service-soft/ui/table';
import { describe, expect, test } from 'vitest';
import { FilterConfig } from 'zibri-contract';

import { EntityTableColumnInput } from './entity-table-column.model';
import { EntityTableUtilities, RELATION_OPTIONS_LIMIT } from './entity-table.utilities';

class Team {
    @Property.string({ displayName: 'Name' })
    name!: string;
}

// the teams a table filters its tasks by.
@Injectable({ providedIn: 'root' })
class TeamService extends EntityService<Team> {
    readonly entity: EntityClass<Team> = Team;
    readonly baseUrl: string = '/api/teams';
}

// the names of the teams an app configures, which the options of a filter inject.
const TEAM_NAMES: InjectionToken<string[]> = new InjectionToken<string[]>('TEAM_NAMES');

enum ShiftKind {
    DAY = 'day',
    NIGHT = 'night'
}

class Shift {
    @Property.number({ displayName: 'Hours' })
    hours!: number;

    @Property.date({ displayName: 'Starts' })
    startsAt!: Date;

    @Property.string({ displayName: 'Kind', enum: ShiftKind })
    kind!: ShiftKind;
}

class Task {
    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.string({ displayName: 'Team', format: 'uuid' })
    teamId!: string;

    @Property.manyToOne({ displayName: 'Team', target: () => Team, joinColumn: 'teamId', service: () => TeamService, label: 'name' })
    team?: Team;
}

class Booking {
    @Property.number({ displayName: 'Hours' })
    hours!: number;

    @Property.string({ displayName: 'Text' })
    text!: string;
}

const CONFIG: EntityTextLabels = { yesLabel: 'Yes', noLabel: 'No' };

// no displayName here is a function, which would run in it.
const INJECTOR: Injector = Injector.create({ providers: [] });

function resolveColumns(order: { title?: true } | false | undefined): TableColumn<Task>[] {
    return EntityTableUtilities.resolveColumns(
        EntityUtilities.resolveProperties(Task),
        ['title', 'team'],
        undefined,
        order,
        CONFIG,
        'en-US',
        INJECTOR
    );
}

describe('EntityTableUtilities', () => {
    test('shows a relation by the label of the other entity, or nothing when the read didn\'t include it', () => {
        const team: TableColumn<Task> | undefined = resolveColumns(undefined)[1];

        expect(team?.value({ title: 'Write', teamId: 't1', team: { name: 'Docs' } })).toBe('Docs');
        expect(team?.value({ title: 'Write', teamId: 't1' })).toBe('');
    });

    test('orders by every column but a relation when the service has no order config, like zibri', () => {
        expect(resolveColumns(undefined).map(column => column.sortable)).toEqual([true, false]);
        expect(resolveColumns({ title: true }).map(column => column.sortable)).toEqual([true, false]);
        expect(resolveColumns(false).map(column => column.sortable)).toEqual([false, false]);
    });

    test('aligns a number to the end and the rest to the start, unless the column says otherwise', () => {
        const columns: TableColumn<Booking>[] = EntityTableUtilities.resolveColumns(
            EntityUtilities.resolveProperties(Booking),
            ['hours', 'text', { key: 'text', align: 'end' }, { key: 'hours', align: 'start' }],
            undefined,
            undefined,
            CONFIG,
            'en-US',
            INJECTOR
        );
        expect(columns.map(column => column.align)).toEqual(['end', 'start', 'end', 'start']);
    });
});
class Address {
    @Property.string({ displayName: 'Street' })
    street!: string;

    @Property.string({ displayName: 'City' })
    city!: string;
}

class Customer {
    @Property.object({ displayName: 'Address', cls: () => Address })
    address!: Address;

    @Property.object({
        displayName: 'Billing',
        cls: () => Address,
        displayStyle: 'dropdown',
        options: [{ label: 'Head office', value: { street: 'Main street 1', city: 'Berlin' } }]
    })
    billing!: Address;
}

describe('EntityTableUtilities with objects', () => {
    test('shows an inline object by its values and one of a select by the label of its option, neither sortable', () => {
        const columns: TableColumn<Customer>[] = EntityTableUtilities.resolveColumns(
            EntityUtilities.resolveProperties(Customer),
            ['address', 'billing'],
            undefined,
            undefined,
            CONFIG,
            'en-US',
            INJECTOR
        );
        const customer: Customer = { address: { street: 'Elm street 2', city: 'Munich' }, billing: { street: 'Main street 1', city: 'Berlin' } };

        expect(columns.map(column => column.value?.(customer))).toEqual(['Elm street 2, Munich', 'Head office']);
        expect(columns.map(column => column.sortable)).toEqual([false, false]);
    });
});

describe('EntityTableUtilities filters', () => {
    test('filters a relation by its joinColumn, with the entities of its service by their labels to choose from', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const properties: EntityProperty<Task>[] = EntityUtilities.resolveProperties(Task);
        const filter: FilterConfig<Task> = { title: 'iLike', teamId: 'oneOf' };
        const loaded: Promise<Record<string, InputOption<unknown>[]>> = EntityTableUtilities.resolveFilterOptions(
            properties,
            ['title', 'team'],
            filter,
            TestBed.inject(Injector)
        );
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne(candidate => candidate.url === '/api/teams');
        expect(request.request.params.get('limit')).toBe(String(RELATION_OPTIONS_LIMIT));
        request.flush({ items: [{ id: 't2', name: 'Sales' }, { id: 't1', name: 'Docs' }], totalAmount: 2 });
        const options: Record<string, InputOption<unknown>[]> = await loaded;
        expect(options).toEqual({ team: [{ label: 'Docs', value: 't1' }, { label: 'Sales', value: 't2' }] });

        const columns: TableColumn<Task>[] = EntityTableUtilities.resolveColumns(
            properties,
            ['title', 'team'],
            filter,
            undefined,
            CONFIG,
            'en-US',
            INJECTOR,
            options
        );
        expect(columns.map(column => column.filter?.type)).toEqual(['text', 'multiSelect']);
        const keys: Record<string, string> = EntityTableUtilities.resolveFilterKeys(properties, ['title', 'team']);
        expect(keys).toEqual({ title: 'title', team: 'teamId' });
        expect(EntityTableUtilities.resolveFilter({ title: 'docs', team: ['t1'] }, filter, keys)).toEqual({ title: 'docs', teamId: ['t1'] });
    });

    test('filters a column by the key and the options its filter says, loaded in the injection context of the table', async () => {
        const injector: Injector = Injector.create({ providers: [{ provide: TEAM_NAMES, useValue: ['Docs', 'Sales'] }] });
        const properties: EntityProperty<Task>[] = EntityUtilities.resolveProperties(Task);
        const columns: EntityTableColumnInput<Task>[] = [
            {
                key: 'title',
                filter: { key: 'teamId', options: async () => await Promise.resolve(inject(TEAM_NAMES).map(name => ({ label: name, value: name }))) }
            }
        ];
        const filter: FilterConfig<Task> = { teamId: 'equals' };

        const options: Record<string, InputOption<unknown>[]> = await EntityTableUtilities.resolveFilterOptions(properties, columns, filter, injector);
        const [column] = EntityTableUtilities.resolveColumns(properties, columns, filter, undefined, CONFIG, 'en-US', injector, options);
        expect(column?.filter).toEqual({ type: 'select', options: [{ label: 'Docs', value: 'Docs' }, { label: 'Sales', value: 'Sales' }] });
        expect(EntityTableUtilities.resolveFilter({ title: 'Docs' }, filter, EntityTableUtilities.resolveFilterKeys(properties, columns)))
            .toEqual({ teamId: 'Docs' });
    });

    test('filters a number and a date by a range, and an enum by several of its members for oneOf', () => {
        const columns: TableColumn<Shift>[] = EntityTableUtilities.resolveColumns(
            EntityUtilities.resolveProperties(Shift),
            ['hours', 'startsAt', 'kind'],
            { hours: 'range', startsAt: 'range', kind: 'oneOf' },
            undefined,
            CONFIG,
            'en-US',
            INJECTOR
        );
        expect(columns.map(column => column.filter?.type)).toEqual(['numberRange', 'dateRange', 'multiSelect']);
        expect(EntityTableUtilities.resolveFilter({ kind: 'night' }, { kind: 'oneOf' })).toEqual({ kind: ['night'] });
    });

    test('filters by a property inside an object by its path, which the filter config and the request name inside the object', () => {
        const properties: EntityProperty<Customer>[] = EntityUtilities.resolveProperties(Customer);
        const columns: EntityTableColumnInput<Customer>[] = [
            { key: 'address', filter: { key: 'address.city' } },
            { key: 'billing', filter: { key: 'billing.country' } }
        ];
        const filter: FilterConfig<Customer> = { address: { city: 'iLike', street: 'iLike' } };

        const resolved: TableColumn<Customer>[] = EntityTableUtilities.resolveColumns(properties, columns, filter, undefined, CONFIG, 'en-US', INJECTOR);
        // a path that names no property has no filter
        expect(resolved.map(column => column.filter?.type)).toEqual(['text', undefined]);
        const keys: Record<string, string> = EntityTableUtilities.resolveFilterKeys(properties, columns);
        expect(EntityTableUtilities.resolveFilter({ address: 'Munich' }, filter, keys)).toEqual({ address: { city: 'Munich' } });
    });
});