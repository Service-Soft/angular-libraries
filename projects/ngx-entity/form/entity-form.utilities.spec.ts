import { inject, InjectionToken, Injector } from '@angular/core';
import { EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { describe, expect, test } from 'vitest';

import { EntityFormTab } from './entity-form-layout.model';
import { EntityFormUtilities } from './entity-form.utilities';

// what the conditions of the properties run in, like the injector of a form.
const INJECTOR: Injector = Injector.create({ providers: [] });

class Customer {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Last name', position: { row: 1, order: 2 } })
    lastName!: string;

    @Property.string({ displayName: 'First name', position: { row: 1, order: 1 }, defaultWidths: [4, 6, 12] })
    firstName!: string;

    @Property.string({ displayName: 'Notes', required: false })
    notes?: string;

    @Property.string({ displayName: 'Street', position: { tab: 2, tabName: 'Address', row: 1 } })
    street!: string;

    @Property.string({ displayName: 'Invoice email', position: { tab: 3 }, required: customer => customer.company != undefined })
    invoiceEmail?: string;

    @Property.string({ displayName: 'Company', required: false, display: customer => customer.notes !== 'private' })
    company?: string;
}

class Order {
    // declared first, shown last
    @Property.string({ displayName: 'History', position: { tab: 'last' } })
    history!: string;

    @Property.string({ displayName: 'Number' })
    number!: string;

    @Property.string({ displayName: 'Note', position: { tab: 3, tabName: 'Notes' }, display: order => order.number !== 'draft' })
    note!: string;
}

function resolveLayout(mode: 'create' | 'update', values: Partial<Customer> = {}): EntityFormTab<Customer>[] {
    return EntityFormUtilities.resolveTabs(EntityUtilities.resolveProperties(Customer), mode, values, INJECTOR, tab => `Part ${tab}`);
}

function resolveKeys(tabs: EntityFormTab<Customer>[]): string[][][] {
    return tabs.map(tab => tab.rows.map(row => row.fields.map(field => field.property.key)));
}

describe('EntityFormUtilities', () => {
    test('lays out tabs and rows by position, the order inside a row, and what has no position after it', () => {
        const tabs: EntityFormTab<Customer>[] = resolveLayout('create');

        expect(tabs.map(tab => tab.label)).toEqual(['Part 1', 'Address', 'Part 3']);
        expect(resolveKeys(tabs)).toEqual([
            [['firstName', 'lastName'], ['notes', 'company']],
            [['street']],
            [['invoiceEmail']]
        ]);
    });

    test('puts the tab "last" after every numbered one, with the number after the highest of the class', () => {
        const resolveOrderTabs: (values: Partial<Order>) => EntityFormTab<Order>[] = values => {
            return EntityFormUtilities.resolveTabs(EntityUtilities.resolveProperties(Order), 'create', values, INJECTOR, tab => `Part ${tab}`);
        };

        expect(resolveOrderTabs({}).map(tab => [tab.tab, tab.label])).toEqual([[1, 'Part 1'], [3, 'Notes'], [4, 'Part 4']]);
        // keeps its number, which is its value in the tabs, while the tab before it is hidden
        expect(resolveOrderTabs({ number: 'draft' }).map(tab => tab.tab)).toEqual([1, 4]);
    });

    test('names a tab by a function in the injection context of the form, like a text the app configures', () => {
        const TAB_LABEL: InjectionToken<string> = new InjectionToken('TAB_LABEL');
        class Invoice {
            @Property.string({ displayName: 'Number' })
            number!: string;

            @Property.string({ displayName: 'Note', position: { tab: 2, tabName: () => inject(TAB_LABEL) } })
            note!: string;
        }
        const injector: Injector = Injector.create({ providers: [{ provide: TAB_LABEL, useValue: 'Notes' }] });

        expect(EntityFormUtilities.resolveTabs(EntityUtilities.resolveProperties(Invoice), 'create', {}, injector, tab => `Part ${tab}`)
            .map(tab => tab.label)).toEqual(['Part 1', 'Notes']);
    });

    test('leaves out what the form doesn\'t display, or leaves out when creating or editing', () => {
        expect(resolveKeys(resolveLayout('update'))[0]).toEqual([['firstName', 'lastName'], ['id', 'notes', 'company']]);
        expect(resolveKeys(resolveLayout('create', { notes: 'private' }))[0]).toEqual([['firstName', 'lastName'], ['notes']]);
    });

    test('gives each field the columns of its widths, and resolves its conditions with the values', () => {
        const tabs: EntityFormTab<Customer>[] = resolveLayout('update', { company: 'ACME' });

        expect(tabs[0]?.rows[0]?.fields[0]?.classes).toBe('col-span-12 md:col-span-6 lg:col-span-4');
        // the id is required, but read only: nothing the user has to fill in.
        expect(tabs[0]?.rows[1]?.fields[0]).toMatchObject({ required: false, readonly: true });
        expect(tabs[2]?.rows[0]?.fields[0]?.required).toBe(true);
        expect(resolveLayout('update')[2]?.rows[0]?.fields[0]?.required).toBe(false);
    });

    test('lines a checkbox up with the inputs of its row, but not one alone, as wide as the row or that is a select', () => {
        class Settings {
            @Property.number({ displayName: 'Day', position: { row: 1 } })
            day!: number;

            @Property.boolean({ displayName: 'Last day', position: { row: 1 } })
            lastDay!: boolean;

            @Property.boolean({ displayName: 'Paused', position: { row: 2 } })
            paused!: boolean;

            @Property.boolean({ displayName: 'Archived', displayStyle: 'dropdown', position: { row: 3 } })
            archived!: boolean;

            @Property.string({ displayName: 'Note', position: { row: 3 } })
            note!: string;

            @Property.boolean({ displayName: 'Notify', defaultWidths: [12, 12, 12], position: { row: 3 } })
            notify!: boolean;
        }
        const rows: [string, boolean][][] = EntityFormUtilities.resolveTabs(EntityUtilities.resolveProperties(Settings), 'create', {}, INJECTOR, () => '')[0]
            ?.rows.map(row => row.fields.map(field => [field.valueKey, field.alignWithInputs])) ?? [];

        expect(rows).toEqual([
            [['day', false], ['lastDay', true]],
            [['paused', false]],
            [['archived', false], ['note', false], ['notify', false]]
        ]);
    });
});