// the DialogService renders the dialogs into the body, so the tests find them there.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { provideEntityFormConfig } from '@service-soft/ngx-entity/form';
import { EntityAction, EntityService } from '@service-soft/ngx-entity/service';
import { provideUnsavedChangesConfig } from '@service-soft/ngx-entity/unsaved-changes';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody } from 'zibri-contract';

import { provideEntityDialogConfig } from './entity-dialog-config.provider';
import { EntityDialogService } from './entity-dialog.service';

class Task {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Title', minLength: 3 })
    title!: string;
}

@Injectable({ providedIn: 'root' })
class TaskService extends EntityService<Task> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';
}

const TASK: Task = { id: 'a1', title: 'Write the docs' };

// the task as the server has it after somebody else changed it, which a field loads.
const CHANGED_TASK: Task = { id: 'a1', title: 'Write the README' };

@Component({
    selector: 'ngx-reload-field',
    template: '<button type="button" (click)="entity.set(changedTask)">Reload</button>'
})
class ReloadFieldComponent extends BaseEntityFieldDirective<Task, unknown> {
    protected readonly changedTask: Task = CHANGED_TASK;
}

class NotedTask extends Task {
    @Property.string({ displayName: 'Notes', required: false })
    notes?: string;

    @Property.custom({ displayName: 'Server', component: async () => await Promise.resolve(ReloadFieldComponent) })
    server?: unknown;
}

@Injectable({ providedIn: 'root' })
class NotedTaskService extends EntityService<NotedTask> {
    readonly entity: EntityClass<NotedTask> = NotedTask;
    readonly baseUrl: string = '/api/tasks';
}

// renders, and lets the requests of the dialog go out, which the tests answer.
async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
}

function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? undefined;
}

function findButton(text: string): HTMLButtonElement | undefined {
    return [...findDialog()?.querySelectorAll('button') ?? []].find(button => button.textContent.trim() === text);
}

function findSave(): HTMLButtonElement | undefined {
    return findButton('Save');
}

// the labels in the list of the changed fields, which is there while the popover is closed as well.
function findChangedFields(): string[] {
    return [...findDialog()?.querySelectorAll('ui-popover li') ?? []].map(item => item.textContent.trim());
}

// the fields load their components first.
async function findInput(label: string): Promise<HTMLInputElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const element: HTMLLabelElement | undefined = [...findDialog()?.querySelectorAll('label') ?? []]
            .find(candidate => candidate.textContent?.trim().startsWith(label));
        const input: HTMLElement | null = document.getElementById(element?.htmlFor ?? '');
        if (!(input instanceof HTMLInputElement)) {
            throw new TypeError(`No input labelled "${label}".`);
        }
        return input;
    });
}

// the question loads the dialogs of ui first.
async function findQuestion(): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Discard your changes?');
    });
}

async function type(label: string, text: string): Promise<void> {
    const input: HTMLInputElement = await findInput(label);
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await settle();
}

describe('EntityDialogService', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    });

    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('creates an entity in a form without the fields left out for creating, and closes with it', async () => {
        const created: Promise<Task | undefined> = TestBed.inject(EntityDialogService).create(TestBed.inject(TaskService), { title: 'New task' });
        await type('Title', 'Write the docs');
        const dialog: HTMLDialogElement | undefined = findDialog();
        expect(FormTestingUtilities.getText(dialog ?? document, 'h2')).toBe('New task');
        expect([...dialog?.querySelectorAll('label') ?? []].map(label => label.textContent?.trim())).toEqual(['Title *']);

        FormTestingUtilities.click(dialog ?? document, 'Save');
        await settle();
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/tasks' });
        expect(request.request.body).toEqual({ title: 'Write the docs' });
        request.flush(TASK);

        expect(await created).toEqual(TASK);
        expect(findDialog()).toBeUndefined();
    });

    test('keeps the dialog open and shows the problems of the values the server refused', async () => {
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK);
        await type('Title', 'Write the README');

        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await settle();
        const body: ErrorResponseBody = {
            status: 400,
            name: 'BadRequestError',
            message: 'The task is invalid.',
            paragraphs: [],
            problems: [{ key: 'title', code: 'unique', message: 'A task with this title exists already.' }]
        };
        TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/tasks/a1' })
            .flush(body, { status: 400, statusText: 'Bad Request' });
        await settle();

        const title: HTMLInputElement = await findInput('Title');
        expect(document.getElementById(title.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('A task with this title exists already.');
        expect(findDialog()).toBeDefined();

        // the refused value can't be saved again, until the user changes it.
        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await settle();
        TestBed.inject(HttpTestingController).expectNone({ method: 'PATCH', url: '/api/tasks/a1' });
        await type('Title', 'Write the changelog');
        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/tasks/a1' })
            .flush({ ...TASK, title: 'Write the changelog' });
        expect(await edited).toEqual({ ...TASK, title: 'Write the changelog' });
    });

    test('enables Save once the user changed a value, and lists the fields they changed', async () => {
        const edited: Promise<NotedTask | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(NotedTaskService), TASK);
        await findInput('Title');
        expect(findSave()?.disabled).toBe(true);
        expect(findChangedFields()).toEqual([]);

        await type('Notes', 'Ask the team');
        await type('Title', 'Write the README');
        expect(findSave()?.disabled).toBe(false);
        // in the order of the form, not the one they were changed in
        expect(findChangedFields()).toEqual(['Title', 'Notes']);
        const trigger: HTMLButtonElement | null | undefined = findDialog()?.querySelector('button[popovertarget]');
        expect(trigger?.textContent.trim()).toBe('2 changes');
        expect(document.getElementById(trigger?.getAttribute('popovertarget') ?? '')?.querySelector('p')?.textContent.trim())
            .toBe('Changed fields');

        await type('Notes', '');
        expect(findChangedFields()).toEqual(['Title']);
        expect(findDialog()?.querySelector('button[popovertarget]')?.textContent.trim()).toBe('1 change');

        await type('Title', TASK.title);
        expect(findSave()?.disabled).toBe(true);
        expect(findDialog()?.querySelector('button[popovertarget]')).toBeNull();
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toBeUndefined();
    });

    test('asks before losing changes on cancel, and closes right away without any', async () => {
        const service: EntityDialogService = TestBed.inject(EntityDialogService);
        const edited: Promise<Task | undefined> = service.edit(TestBed.inject(TaskService), TASK);
        await type('Title', 'Something else');

        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await findQuestion();
        FormTestingUtilities.click(findDialog() ?? document, 'Keep editing');
        await settle();
        expect((await findInput('Title')).value).toBe('Something else');

        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await findQuestion();
        FormTestingUtilities.click(findDialog() ?? document, 'Discard');
        expect(await edited).toBeUndefined();

        const unchanged: Promise<Task | undefined> = service.edit(TestBed.inject(TaskService), TASK);
        await findInput('Title');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await unchanged).toBeUndefined();
    });

    test('takes the entity a field replaced the values with as saved, and then sends only what the user changed', async () => {
        const service: EntityDialogService = TestBed.inject(EntityDialogService);
        const discarded: Promise<NotedTask | undefined> = service.edit(TestBed.inject(NotedTaskService), TASK);
        await type('Title', 'Something else');
        FormTestingUtilities.click(findDialog() ?? document, 'Reload');
        await settle();
        expect((await findInput('Title')).value).toBe('Write the README');
        // nothing to lose, so cancel asks nothing
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await discarded).toBeUndefined();

        const edited: Promise<NotedTask | undefined> = service.edit(TestBed.inject(NotedTaskService), TASK);
        await findInput('Title');
        FormTestingUtilities.click(findDialog() ?? document, 'Reload');
        await settle();
        await type('Notes', 'Ask the team');
        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await settle();
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/tasks/a1' });
        // not the title, which the server has already
        expect(request.request.body).toEqual({ notes: 'Ask the team' });
        request.flush({ ...CHANGED_TASK, notes: 'Ask the team' });
        expect(await edited).toEqual({ ...CHANGED_TASK, notes: 'Ask the team' });
    });

    test('asks before it saves when provideEntityFormConfig says so, and keeps editing when the user goes back', async () => {
        TestBed.configureTestingModule({ providers: [provideEntityFormConfig({ confirmSave: true })] });
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK);
        await type('Title', 'Write the README');

        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Save your changes?');
        });
        FormTestingUtilities.click(findDialog() ?? document, 'Back to editing');
        await settle();
        TestBed.inject(HttpTestingController).expectNone({ method: 'PATCH', url: '/api/tasks/a1' });

        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Save your changes?');
        });
        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/tasks/a1' })
            .flush({ ...TASK, title: 'Write the README' });
        expect(await edited).toEqual({ ...TASK, title: 'Write the README' });
    });

    test('runs an action of the menu at the heading after asking, and leaves the one it can\'t do disabled', async () => {
        const sent: Task[] = [];
        const actions: EntityAction<Task>[] = [
            { label: 'Send', run: task => sent.push(task), confirm: { title: 'Send the task?' } },
            { label: 'Archive', run: () => undefined, enabled: task => task.title !== TASK.title }
        ];
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK, { actions });
        await findInput('Title');
        expect(findButton('Archive')?.disabled).toBe(true);
        // in the menu, which the button next to the heading opens, not next to Save
        const trigger: HTMLButtonElement | null | undefined = findDialog()?.querySelector('button[aria-label="Actions"]');
        expect(findButton('Archive')?.closest('ui-menu')?.id).toBe(trigger?.getAttribute('popovertarget'));

        FormTestingUtilities.click(findDialog() ?? document, 'Send');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Send the task?');
        });
        FormTestingUtilities.click(findDialog() ?? document, 'Send');
        await settle();
        expect(sent).toEqual([TASK]);

        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toBeUndefined();
    });

    test('closes after an action with `after: \'close\'` with the entity it ran with, as a field replaced it', async () => {
        const issued: NotedTask[] = [];
        const actions: EntityAction<NotedTask>[] = [{ label: 'Issue', run: task => issued.push(task), after: 'close' }];
        const edited: Promise<NotedTask | undefined> = TestBed.inject(EntityDialogService)
            .edit(TestBed.inject(NotedTaskService), TASK, { actions });
        await findInput('Title');
        FormTestingUtilities.click(findDialog() ?? document, 'Reload');
        await settle();

        FormTestingUtilities.click(findDialog() ?? document, 'Issue');
        expect(await edited).toEqual(CHANGED_TASK);
        expect(issued).toEqual([CHANGED_TASK]);
    });

    test('closes on cancel with the entity an action with `after: \'reload\'` loaded again, as it changed', async () => {
        const actions: EntityAction<Task>[] = [{ label: 'Rename', run: () => undefined, after: 'reload' }];
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK, { actions });
        await findInput('Title');

        FormTestingUtilities.click(findDialog() ?? document, 'Rename');
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/api/tasks/a1' })
            .flush(CHANGED_TASK);
        await settle();
        expect((await findInput('Title')).value).toBe('Write the README');

        // nothing to lose, so cancel asks nothing
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toEqual(CHANGED_TASK);
    });

    test('closes with changes without asking when provideUnsavedChangesConfig says not to ask', async () => {
        TestBed.configureTestingModule({ providers: [provideUnsavedChangesConfig({ ask: false })] });
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK);
        await type('Title', 'Something else');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toBeUndefined();
    });

    test('deletes right away when provideEntityDialogConfig doesn\'t ask', async () => {
        TestBed.configureTestingModule({ providers: [provideEntityDialogConfig({ confirmDelete: false })] });
        const deleted: Promise<boolean> = TestBed.inject(EntityDialogService).delete(TestBed.inject(TaskService), TASK);
        await settle();
        expect(findDialog()).toBeUndefined();
        HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        expect(await deleted).toBe(true);
    });

    test('deletes an entity once the user confirms, and nothing when they cancel', async () => {
        const service: EntityDialogService = TestBed.inject(EntityDialogService);
        const http: HttpTestingController = TestBed.inject(HttpTestingController);

        const kept: Promise<boolean> = service.delete(TestBed.inject(TaskService), TASK);
        await settle();
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await kept).toBe(false);

        const deleted: Promise<boolean> = service.delete(TestBed.inject(TaskService), TASK, { title: 'Delete "Write the docs"?' });
        await settle();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Delete "Write the docs"?');
        FormTestingUtilities.click(findDialog() ?? document, 'Delete');
        await settle();
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        expect(await deleted).toBe(true);
    });
});