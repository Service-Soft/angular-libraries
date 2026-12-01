// the field in the editor of ngx-entity, like an app shows it. The questions before undoing render into the body.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, inject, input, InputSignal, Service } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeSetService, provideChangeSetService } from '@service-soft/ngx-change-sets/change-sets';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ChangeSet, ChangeSetEntity, ChangeSetType, ResetChangeSetResult } from 'zibri-contract';

import { ChangeSetsFieldData } from './change-sets-field-data.model';
import { ChangeSetsFieldComponent } from './change-sets-field.component';

class User {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, display: false })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;

    @Property.custom({
        displayName: 'History',
        component: async () => await Promise.resolve(ChangeSetsFieldComponent),
        data: { changeSetsApiBaseUrl: '/api/users' } satisfies ChangeSetsFieldData,
        position: { tab: 'last', tabName: 'History' }
    })
    changeSets?: ChangeSet[];
}

@Service()
class UserService extends EntityService<User> {
    readonly entity: EntityClass<User> = User;
    readonly baseUrl: string = '/api/users';
}

@Service({ autoProvided: false })
class TestChangeSetService extends ChangeSetService {
    override openCreatedBy(): void {}
}

function createChangeSet(id: string, changeSetType: ChangeSetType, createdAt: string, previousName: string | undefined, name: string): ChangeSet {
    return {
        id,
        type: changeSetType,
        createdAt: String(BigInt(new Date(createdAt).getTime()) * 1_000_000n),
        changeSetEntityId: 'u1',
        changes: [{ id: `${id}-0`, changeSetId: id, key: 'name', previousValue: previousName, newValue: name }]
    };
}

const CREATED: ChangeSet = createChangeSet('1', ChangeSetType.CREATE, '2026-10-01T09:00:00', undefined, 'Jane Doe');

// renamed after it was created
const USER: User = {
    id: 'u1',
    name: 'Jane Smith',
    changeSets: [CREATED, createChangeSet('2', ChangeSetType.UPDATE, '2026-10-02T09:00:00', 'Jane Doe', 'Jane Smith')]
};

// the renaming undone, as the server answers it
const RESET_USER: User & ChangeSetEntity = {
    id: 'u1',
    name: 'Jane Doe',
    changeSets: [CREATED, createChangeSet('3', ChangeSetType.RESET, '2026-10-03T09:00:00', 'Jane Smith', 'Jane Doe')]
};

@Component({
    selector: 'ngx-host',
    template: '<ngx-entity-editor [service]="service" [entity]="user()" />',
    imports: [EntityEditorComponent]
})
class HostComponent {
    readonly service: UserService = inject(UserService);
    readonly user: InputSignal<User | undefined> = input<User>();
}

async function render(user: User | undefined): Promise<HTMLElement> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('user', user);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
}

// renders, and lets the requests go out, which the tests answer.
async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
}

// the fields load their components first.
async function findInput(root: HTMLElement, label: string): Promise<HTMLInputElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const labelled: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(root, label);
        if (labelled == undefined) {
            throw new TypeError(`No input labelled "${label}".`);
        }
        return labelled;
    });
}

async function type(root: HTMLElement, label: string, text: string): Promise<void> {
    const labelled: HTMLInputElement = await findInput(root, label);
    labelled.value = text;
    labelled.dispatchEvent(new Event('input'));
    await settle();
}

async function openHistory(root: HTMLElement): Promise<HTMLElement> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect([...root.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim())).toEqual(['General', 'History']);
    });
    [...root.querySelectorAll<HTMLElement>('[role="tab"]')].find(tab => tab.textContent.trim() === 'History')?.click();
    await settle();
    const field: HTMLElement | null = root.querySelector('ngx-change-sets-field');
    if (field == undefined) {
        throw new Error('The field of the change sets did not render.');
    }
    return field;
}

describe('ChangeSetsFieldComponent', () => {
    let removeModalDialogs: () => void;
    let removePopovers: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        // the menu that undoes a change set
        removePopovers = PopoverTestingUtilities.addPopovers();
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideChangeSetService(TestChangeSetService)]
        });
    });

    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        removeModalDialogs();
        removePopovers();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('shows the change sets of the entity on the last tab of its form, newest first', async () => {
        const field: HTMLElement = await openHistory(await render(USER));

        const summaries: string[] = [...field.querySelectorAll('summary')].map(summary => summary.textContent.replaceAll(/\s+/g, ' ').trim());
        expect(summaries.map(summary => summary.split(' ')[0])).toEqual(['Updated', 'Created']);
    });

    test('says that a new entity has no change sets yet, and creates it without them', async () => {
        const root: HTMLElement = await render(undefined);
        const field: HTMLElement = await openHistory(root);
        expect(field.querySelector('ngx-change-sets')).toBeNull();
        expect(field.textContent).toContain('The changes show here once this is saved.');

        await type(root, 'Name', 'Jane Doe');
        FormTestingUtilities.click(root, 'Save');
        await settle();
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/users' });
        expect(request.request.body).toEqual({ name: 'Jane Doe' });
        request.flush({ id: 'u1', name: 'Jane Doe', changeSets: [CREATED] });
    });

    test('shows the entity the server answered after a reset in the form, which then saves only what the user changes', async () => {
        const root: HTMLElement = await render(USER);
        const field: HTMLElement = await openHistory(root);
        const http: HttpTestingController = TestBed.inject(HttpTestingController);

        // the menu of the newest change set
        FormTestingUtilities.click(field.querySelector('details') ?? field, 'Reset');
        await settle();
        FormTestingUtilities.click(field.querySelector('ui-menu') ?? field, 'This change set');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(document.querySelector('dialog[open] h2')?.textContent.trim()).toBe('Reset this change set?');
        });
        FormTestingUtilities.click(document.querySelector('dialog[open]') ?? document, 'Reset');
        await settle();
        const reset: TestRequest = http.expectOne({ method: 'POST', url: '/api/users/u1/reset' });
        expect(reset.request.body).toEqual({ changeSetId: '2' });
        const result: ResetChangeSetResult<User & ChangeSetEntity> = { entity: RESET_USER, changedValues: { name: 'Jane Doe' } };
        reset.flush(result);
        await settle();

        expect((await findInput(root, 'Name')).value).toBe('Jane Doe');
        expect([...field.querySelectorAll('summary')].map(summary => summary.textContent.trim().split(/\s/)[0])).toEqual(['Reset', 'Created']);

        await type(root, 'Name', 'Jane Miller');
        FormTestingUtilities.click(root, 'Save');
        await settle();
        const update: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/users/u1' });
        // not the change sets, which differ from the ones the form started with, but not from what the server has
        expect(update.request.body).toEqual({ name: 'Jane Miller' });
        update.flush({ ...RESET_USER, name: 'Jane Miller' });
    });
});