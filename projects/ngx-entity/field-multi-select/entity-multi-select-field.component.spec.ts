import { Component, inject, Injector, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntityClass, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { FormTestingUtilities } from 'testing/form';
import { describe, expect, test, vi } from 'vitest';

enum Weekday {
    MONDAY = 'Monday',
    FRIDAY = 'Friday'
}

enum Priority {
    LOW = 1,
    HIGH = 2
}

class Shift {
    @Property.array({
        displayName: 'Days',
        required: true,
        items: { type: 'string', enum: Weekday, enumLabels: { Friday: 'Fri' } }
    })
    days!: Weekday[];

    @Property.array({ displayName: 'Priorities', items: { type: 'number', enum: Priority } })
    priorities!: Priority[];

    @Property.array({ displayName: 'Rooms', items: { type: 'string', options: ['Hall', 'Office'], restrictToOptions: true } })
    rooms!: string[];

    @Property.array({ displayName: 'Notes', items: { type: 'string', options: ['late'] } })
    notes!: string[];

    @Property.string({ displayName: 'Building', required: false, displayStyle: 'dropdown', options: ['North', 'South'] })
    building?: string;

    // the desks the server answers for the building
    @Property.array({
        displayName: 'Desks',
        items: {
            type: 'string',
            restrictToOptions: true,
            loadOptions: async shift => await Promise.resolve(shift.building == undefined ? [] : [`${shift.building} 1`, 'Shared']),
            loadOptionsDependsOn: ['building']
        }
    })
    desks!: string[];

    // the roles the server offers, which name them by a label of their own, or by their value
    @Property.array({
        displayName: 'Roles',
        items: {
            type: 'string',
            restrictToOptions: true,
            loadOptions: async () => await Promise.resolve([{ value: 'member', label: 'Member' }, 'guest'])
        }
    })
    roles!: string[];

    // the people of a team, too many to scroll through
    @Property.array({ displayName: 'Guests', items: { type: 'string', options: ['Ada', 'Grace'], restrictToOptions: true, searchable: true } })
    guests!: string[];
}

@Component({
    selector: 'ngx-host',
    template: '<ngx-entity-form [entity]="entity" [(value)]="value" />',
    imports: [EntityFormComponent]
})
class HostComponent {
    readonly entity: EntityClass<Shift> = Shift;
    readonly value: WritableSignal<Partial<Shift>> = signal(EntityUtilities.resolveDefaults(Shift, inject(Injector)));
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    // the fields load their components first.
    await fixture.whenStable();
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getSelect(root: HTMLElement, label: string): HTMLSelectElement {
    const select: HTMLSelectElement | undefined = FormTestingUtilities.findLabelledSelect(root, label);
    if (select == undefined) {
        throw new Error(`No select labelled "${label}".`);
    }
    return select;
}

async function choose(fixture: ComponentFixture<HostComponent>, select: HTMLSelectElement, label: string): Promise<void> {
    const field: Element | null = select.closest('ui-input-multi-select');
    const combobox: HTMLElement | null | undefined = field?.querySelector<HTMLElement>('[role="combobox"]');
    // the list stays open while options are chosen
    if (combobox?.getAttribute('aria-expanded') !== 'true') {
        combobox?.click();
    }
    await fixture.whenStable();
    [...field?.querySelectorAll<HTMLElement>('[role="option"]') ?? []]
        .find(option => option.textContent.trim() === label)
        ?.click();
    await fixture.whenStable();
}

describe('EntityMultiSelectFieldComponent', () => {
    test('lets the user search the options by typing when its items are searchable', async () => {
        const [fixture, root] = await render();
        expect(FormTestingUtilities.findLabelledCombobox(root, 'Rooms')).toBeUndefined();
        const search: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(root, 'Guests');
        if (search == undefined) {
            throw new Error('Guests can not be searched.');
        }

        search.value = 'gr';
        search.dispatchEvent(new Event('input'));
        await fixture.whenStable();

        const field: Element | null = search.closest('ui-input-multi-select');
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect([...field?.querySelectorAll('[role="option"]') ?? []].map(option => option.textContent.trim())).toEqual(['Grace']);
        });
    });

    test('chooses the members of an enum by their labels, and starts with an empty array that a required one refuses', async () => {
        const [fixture, root] = await render();
        const days: HTMLSelectElement = getSelect(root, 'Days');
        expect(days.multiple).toBe(true);
        expect([...days.options].map(option => option.text.trim())).toEqual(['Monday', 'Fri']);
        expect(days.checkValidity()).toBe(false);

        await choose(fixture, days, 'Fri');
        await choose(fixture, days, 'Monday');
        // in the order of the enum, not of the clicks
        expect(fixture.componentInstance.value().days).toEqual([Weekday.MONDAY, Weekday.FRIDAY]);
        expect(days.checkValidity()).toBe(true);

        await choose(fixture, days, 'Fri');
        expect(fixture.componentInstance.value().days).toEqual([Weekday.MONDAY]);
    });

    test('is the field of a number enum and of strings restricted to their options, while other strings stay chips', async () => {
        const [fixture, root] = await render();
        const rooms: HTMLSelectElement = getSelect(root, 'Rooms');
        expect(getSelect(root, 'Priorities').multiple).toBe(true);
        expect([...rooms.options].map(option => option.text.trim())).toEqual(['Hall', 'Office']);
        // typed in with the options as suggestions
        expect(FormTestingUtilities.findLabelledInput(root, 'Notes')).toBeDefined();

        await choose(fixture, rooms, 'Office');
        expect(fixture.componentInstance.value().rooms).toEqual(['Office']);
    });

    test('shows loaded options by their labels and chooses their values', async () => {
        const [fixture, root] = await render();
        const roles: HTMLSelectElement = getSelect(root, 'Roles');
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect([...roles.options].map(option => option.text.trim())).toEqual(['Member', 'guest']);
        });

        await choose(fixture, roles, 'Member');
        expect(fixture.componentInstance.value().roles).toEqual(['member']);
    });

    test('loads its options again when a value they depend on changes, and drops the items they no longer offer', async () => {
        const [fixture, root] = await render();
        const desks: HTMLSelectElement = getSelect(root, 'Desks');
        const findLabels: () => string[] = () => [...desks.options].map(option => option.text.trim());
        fixture.componentInstance.value.update(value => ({ ...value, building: 'North' }));
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['North 1', 'Shared']);
        });
        await choose(fixture, desks, 'North 1');
        await choose(fixture, desks, 'Shared');
        expect(fixture.componentInstance.value().desks).toEqual(['North 1', 'Shared']);

        fixture.componentInstance.value.update(value => ({ ...value, building: 'South' }));
        await vi.waitFor(async () => {
            await fixture.whenStable();
            expect(findLabels()).toEqual(['South 1', 'Shared']);
        });
        expect(fixture.componentInstance.value().desks).toEqual(['Shared']);
    });
});