// the DialogService renders the dialogs into the body, so the tests find them there.
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, inject, Injectable, InjectionToken, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EntityClass, formAction, Property } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { provideEntityFormConfig } from '@service-soft/ngx-entity/form';
import { EntityAction, EntityService } from '@service-soft/ngx-entity/service';
import { provideUnsavedChangesConfig } from '@service-soft/ngx-entity/unsaved-changes';
import { firstValueFrom } from 'rxjs';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody, FilterConfig, OrderConfig } from 'zibri-contract';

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

type ProjectScope = { projectId: string };

// the tasks of a project are listed and created below it, and read, changed and deleted at their own urls.
@Injectable({ providedIn: 'root' })
class ProjectTaskService extends EntityService<Task, FilterConfig<Task>, OrderConfig<Task>, ProjectScope> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';

    protected override resolveCollectionUrl(scope: ProjectScope | undefined): string {
        return scope == undefined ? this.baseUrl : `/api/projects/${scope.projectId}/tasks`;
    }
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

// the values an action asks for before it runs, like the body of a request of the api.
class Postponement {
    @Property.string({ displayName: 'Until' })
    until!: string;

    @Property.string({ displayName: 'Reason', minLength: 3 })
    reason!: string;
}

// a part of the app with a config of its own, like a page of drafts.
@Component({
    selector: 'ngx-task-section',
    template: '',
    providers: [provideEntityDialogConfig({ confirmDelete: false, fullHeight: true })]
})
class TaskSectionComponent {
    readonly dialogs: EntityDialogService = inject(EntityDialogService);
}

// a label an app configures for a part of it, like `() => inject(BANK_CONFIG).labels.iban`
const NOTE_LABEL: InjectionToken<string> = new InjectionToken<string>('NOTE_LABEL', { factory: () => 'Note' });

// a list that answers less of a task than the route of one, and an action that depends on it.
@Injectable({ providedIn: 'root' })
class LoadedTaskService extends EntityService<Task> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';
    override readonly loadBeforeEdit: boolean = true;
}

class LabelledTask {
    @Property.string({ displayName: () => inject(NOTE_LABEL) })
    note!: string;
}

@Injectable({ providedIn: 'root' })
class LabelledTaskService extends EntityService<LabelledTask> {
    readonly entity: EntityClass<LabelledTask> = LabelledTask;
    readonly baseUrl: string = '/api/tasks';
}

// a part of the app, like a route, that provides what the forms opened from it show.
@Component({
    selector: 'ngx-labelled-section',
    template: '',
    providers: [{ provide: NOTE_LABEL, useValue: 'Comment' }]
})
class LabelledSectionComponent {
    readonly injector: Injector = inject(Injector);
}

/**
 * What a form needs to know beside its values, like whether the books get their first fiscal year.
 */
type BooksContext = { isFirst: boolean, currency: string };

const BOOKS_CONTEXT: InjectionToken<BooksContext> = new InjectionToken<BooksContext>(
    'BOOKS_CONTEXT',
    { factory: () => ({ isFirst: false, currency: 'EUR' }) }
);

// the opening balance only for the first fiscal year of the books, in the currency of the books by default
class Booking {
    @Property.string({
        displayName: 'Opening balance',
        display: () => inject(BOOKS_CONTEXT).isFirst,
        required: () => inject(BOOKS_CONTEXT).isFirst
    })
    openingBalance?: string;

    @Property.string({ displayName: 'Currency', default: () => inject(BOOKS_CONTEXT).currency })
    currency!: string;
}

@Injectable({ providedIn: 'root' })
class BookingService extends EntityService<Booking> {
    readonly entity: EntityClass<Booking> = Booking;
    readonly baseUrl: string = '/api/bookings';
}

// the view that opens the form of the first fiscal year, which provides what the form needs to know.
@Component({
    selector: 'ngx-first-year-section',
    template: '',
    providers: [{ provide: BOOKS_CONTEXT, useValue: { isFirst: true, currency: 'CHF' } }]
})
class FirstYearSectionComponent {
    readonly injector: Injector = inject(Injector);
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
        for (const dialog of document.querySelectorAll('ui-dialog, ui-snackbar')) {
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

    test('focuses the first field once the form rendered it, which loads after the dialog opened', async () => {
        void TestBed.inject(EntityDialogService).create(TestBed.inject(TaskService), { title: 'New task' });
        const title: HTMLInputElement = await findInput('Title');
        await settle();

        expect(document.activeElement).toBe(title);
    });

    test('loads the entity before it edits it, when its service says so, and closes with nothing when nothing changed', async () => {
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService)
            .edit(TestBed.inject(LoadedTaskService), TASK, { title: task => task.title });
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/api/tasks/a1' });
        expect(findDialog()).toBeUndefined();
        request.flush(CHANGED_TASK);

        expect((await findInput('Title')).value).toBe('Write the README');
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Write the README');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await expect(edited).resolves.toBeUndefined();
    });

    test('leaves the focus where the dialog put it when it only shows the entity', async () => {
        void TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK, { readonly: true });
        await vi.waitFor(() => {
            TestBed.tick();
            if (findDialog()?.querySelector('ngx-entity-form label') == undefined) {
                throw new Error('The form did not render.');
            }
        });
        await settle();

        const form: Element | null | undefined = findDialog()?.querySelector('ngx-entity-form');
        expect(form?.contains(document.activeElement)).toBe(false);
    });

    test('creates an entity below its scope', async () => {
        const created: Promise<Task | undefined> = TestBed.inject(EntityDialogService)
            .create(TestBed.inject(ProjectTaskService), { scope: { projectId: 'p1' } });
        await type('Title', 'Write the docs');

        FormTestingUtilities.click(findDialog() ?? document, 'Save');
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/projects/p1/tasks' })
            .flush(TASK);

        expect(await created).toEqual(TASK);
    });

    test('says what it does while the server saves, with a spinner in Save, and the others waiting', async () => {
        const created: Promise<Task | undefined> = TestBed.inject(EntityDialogService)
            .create(TestBed.inject(TaskService), { savingLabel: 'Testing the connection…' });
        await type('Title', 'Write the docs');
        const status: () => string | undefined = () => findDialog()?.querySelector('[role="status"]')?.textContent.trim();
        expect(status()).toBe('');

        findSave()?.click();
        await settle();
        expect(findSave()?.getAttribute('aria-busy')).toBe('true');
        expect(findButton('Cancel')?.disabled).toBe(true);
        expect(status()).toBe('Testing the connection…');

        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/tasks' })
            .flush(TASK);
        expect(await created).toEqual(TASK);
    });

    test('says Saving… by default while the server saves', async () => {
        void TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK);
        await type('Title', 'Write the README');
        findSave()?.click();
        await settle();
        expect(findDialog()?.querySelector('[role="status"]')?.textContent.trim()).toBe('Saving…');
        TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/tasks/a1' })
            .flush(CHANGED_TASK);
        await settle();
    });

    test('waits in its question for the deletion, and keeps it open when the server refuses it', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        const deleted: Promise<boolean> = TestBed.inject(EntityDialogService).delete(TestBed.inject(TaskService), TASK);
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findButton('Delete')).toBeDefined();
        });

        findButton('Delete')?.click();
        await settle();
        expect(findButton('Delete')?.getAttribute('aria-busy')).toBe('true');
        const refusal: ErrorResponseBody = {
            status: 409,
            name: 'ConflictError',
            message: 'The task is still planned.',
            paragraphs: [],
            problems: []
        };
        TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: '/api/tasks/a1' })
            .flush(refusal, { status: 409, statusText: 'Conflict' });
        await settle();
        expect(errors).toHaveLength(1);
        expect(findButton('Delete')?.hasAttribute('aria-busy')).toBe(false);

        findButton('Delete')?.click();
        await settle();
        HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        expect(await deleted).toBe(true);
        expect(findDialog()).toBeUndefined();
    });

    test('asks the question of the entity it deletes, and says nothing once it is deleted unless notifyChanges says so', async () => {
        const dialogs: EntityDialogService = TestBed.inject(EntityDialogService);
        const service: TaskService = TestBed.inject(TaskService);
        const deleteTask: () => Promise<boolean> = async () => {
            const deleted: Promise<boolean> = dialogs.delete(service, TASK, {
                title: task => `Delete "${task.title}"?`,
                paragraphs: task => [`${task.title} is gone for good.`]
            });
            await vi.waitFor(() => {
                TestBed.tick();
                expect(findButton('Delete')).toBeDefined();
            });
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Delete "Write the docs"?');
            expect(findDialog()?.textContent).toContain('Write the docs is gone for good.');
            findButton('Delete')?.click();
            await settle();
            HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
            return await deleted;
        };

        expect(await deleteTask()).toBe(true);
        expect(document.querySelector('ui-snackbar')).toBeNull();
    });

    test('says that an entity was created, saved or deleted, with notifyChanges', async () => {
        TestBed.configureTestingModule({ providers: [provideEntityFormConfig({ notifyChanges: true })] });
        const dialogs: EntityDialogService = TestBed.inject(EntityDialogService);
        const service: TaskService = TestBed.inject(TaskService);
        const snackbar: () => string | undefined = () => document.querySelector('ui-snackbar')?.textContent?.trim();

        const created: Promise<Task | undefined> = dialogs.create(service);
        await type('Title', 'Write the docs');
        findSave()?.click();
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/tasks' })
            .flush(TASK);
        await created;
        await expect.poll(snackbar).toBe('Created.');

        const edited: Promise<Task | undefined> = dialogs.edit(service, TASK);
        await type('Title', 'Write the README');
        findSave()?.click();
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: '/api/tasks/a1' })
            .flush(CHANGED_TASK);
        await edited;
        await expect.poll(snackbar).toBe('Saved.');

        const deleted: Promise<boolean> = dialogs.delete(service, TASK);
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findButton('Delete')).toBeDefined();
        });
        findButton('Delete')?.click();
        await settle();
        HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        await deleted;
        await expect.poll(snackbar).toBe('Deleted.');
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

    test('creates with the label and the question it is given, whatever provideEntityFormConfig says', async () => {
        const created: Promise<Task | undefined> = TestBed.inject(EntityDialogService).create(TestBed.inject(TaskService), {
            saveLabel: 'Post',
            confirm: { title: 'Post the task?', paragraphs: ['It is only reversed afterwards.'], color: 'error' }
        });
        await type('Title', 'Write the docs');
        expect(findSave()).toBeUndefined();

        FormTestingUtilities.click(findDialog() ?? document, 'Post');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Post the task?');
        });
        expect(findDialog()?.textContent).toContain('It is only reversed afterwards.');
        expect(findButton('Post')?.className).toContain('bg-error');
        FormTestingUtilities.click(findDialog() ?? document, 'Back to editing');
        await settle();
        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: '/api/tasks' });

        FormTestingUtilities.click(findDialog() ?? document, 'Post');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Post the task?');
        });
        FormTestingUtilities.click(findDialog() ?? document, 'Post');
        await settle();
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/tasks' })
            .flush(TASK);
        expect(await created).toEqual(TASK);
    });

    test('asks for the values of an action with a form, then its question, and runs it with them', async () => {
        const postponed: [Task, Partial<Postponement>][] = [];
        const actions: EntityAction<Task>[] = [
            formAction({
                label: 'Postpone',
                form: {
                    entity: () => Postponement,
                    title: 'Postpone the task',
                    values: task => ({ reason: `${task.title} later` }),
                    callouts: [{ tone: 'warning', text: 'The task is overdue already.' }],
                    color: 'error'
                },
                confirm: { title: 'Postpone it?' },
                run: (task, values) => postponed.push([task, values]),
                after: 'reload'
            })
        ];
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK, { actions });
        await findInput('Title');

        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        expect((await findInput('Reason')).value).toBe('Write the docs later');
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Postpone the task');
        expect(findButton('Postpone')?.className).toContain('bg-error');
        expect(findDialog()?.querySelector('ui-callout')?.textContent).toContain('Warning');
        expect(findDialog()?.querySelector('ui-callout')?.textContent).toContain('The task is overdue already.');
        // the browser checks the values first, like the required date
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await settle();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Postpone the task');

        await type('Until', '2027-01-31');
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Postpone it?');
        });
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await settle();
        expect(postponed).toEqual([[TASK, { until: '2027-01-31', reason: 'Write the docs later' }]]);
        TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/api/tasks/a1' })
            .flush(CHANGED_TASK);
        await settle();
        expect((await findInput('Title')).value).toBe('Write the README');

        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toEqual(CHANGED_TASK);
    });

    test('closes the form of an action on cancel, asking first about changed values when the config or the action says so', async () => {
        TestBed.configureTestingModule({ providers: [provideEntityFormConfig({ confirmDiscardActionForm: true })] });
        const postpone: EntityAction<Task> = formAction({ label: 'Postpone', form: { entity: () => Postponement }, run: () => undefined });
        const postponeQuickly: EntityAction<Task> = formAction({
            label: 'Postpone quickly',
            form: { entity: () => Postponement, confirmDiscard: false },
            run: () => undefined
        });
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService)
            .edit(TestBed.inject(TaskService), TASK, { actions: [postpone, postponeQuickly] });
        await findInput('Title');

        // nothing changed, so it closes right away
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await findInput('Reason');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Edit');

        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await type('Reason', 'Holidays');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await findQuestion();
        FormTestingUtilities.click(findDialog() ?? document, 'Keep editing');
        await settle();
        expect((await findInput('Reason')).value).toBe('Holidays');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await findQuestion();
        FormTestingUtilities.click(findDialog() ?? document, 'Discard');
        await settle();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Edit');

        // the action doesn't ask, whatever the config says
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone quickly');
        await type('Reason', 'Holidays');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Edit');

        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toBeUndefined();
    });

    test('keeps the form of an action open with the problems of the values the server refused, until it ran', async () => {
        const actions: EntityAction<Task>[] = [
            formAction({
                label: 'Postpone',
                form: { entity: () => Postponement },
                run: async (task, values) => await firstValueFrom(TestBed.inject(HttpClient).post(`/api/tasks/${task.id}/postpone`, values))
            })
        ];
        const edited: Promise<Task | undefined> = TestBed.inject(EntityDialogService).edit(TestBed.inject(TaskService), TASK, { actions });
        await findInput('Title');
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await type('Until', '2027-01-31');
        await type('Reason', 'Holidays');

        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await settle();
        const body: ErrorResponseBody = {
            status: 400,
            name: 'BadRequestError',
            message: 'The postponement is invalid.',
            paragraphs: [],
            problems: [{ key: 'until', code: 'max', message: 'A task can be postponed by a year at most.' }]
        };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/tasks/a1/postpone' })
            .flush(body, { status: 400, statusText: 'Bad Request' });
        await settle();
        const until: HTMLInputElement = await findInput('Until');
        expect(document.getElementById(until.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe('A task can be postponed by a year at most.');

        await type('Until', '2027-01-15');
        FormTestingUtilities.click(findDialog() ?? document, 'Postpone');
        await settle();
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/tasks/a1/postpone' });
        expect(request.request.body).toEqual({ until: '2027-01-15', reason: 'Holidays' });
        request.flush({});
        await settle();
        // back in the editor, which the action didn't ask to reload or close
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Edit');

        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        expect(await edited).toBeUndefined();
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

    test('opens the form as wide and as high as provideEntityDialogConfig says, unless the call says otherwise', async () => {
        TestBed.configureTestingModule({ providers: [provideEntityDialogConfig({ size: 'md', fullHeight: true })] });
        const service: EntityDialogService = TestBed.inject(EntityDialogService);

        void service.create(TestBed.inject(TaskService));
        await findInput('Title');
        expect(findDialog()?.classList).toContain('max-w-lg');
        expect(findDialog()?.classList).toContain('h-full');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();

        void service.edit(TestBed.inject(TaskService), TASK, { size: 'lg', fullHeight: false });
        await findInput('Title');
        expect(findDialog()?.classList).toContain('max-w-4xl');
        expect(findDialog()?.classList).not.toContain('h-full');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
    });

    test('opens the form wide by default', async () => {
        void TestBed.inject(EntityDialogService).create(TestBed.inject(TaskService));
        await findInput('Title');
        expect(findDialog()?.classList).toContain('max-w-4xl');
        expect(findDialog()?.classList).not.toContain('h-full');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
    });

    test('uses the config of the part of the app it is injected in', async () => {
        const section: TaskSectionComponent = TestBed.createComponent(TaskSectionComponent).componentInstance;

        const deleted: Promise<boolean> = section.dialogs.delete(TestBed.inject(TaskService), TASK);
        await settle();
        expect(findDialog()).toBeUndefined();
        HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        expect(await deleted).toBe(true);

        void section.dialogs.create(TestBed.inject(TaskService));
        await findInput('Title');
        expect(findDialog()?.classList).toContain('h-full');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();

        // the one of the root still asks
        void TestBed.inject(EntityDialogService).delete(TestBed.inject(TaskService), TASK);
        await settle();
        expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Delete this?');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
    });

    test('opens the form with the injector it is given, whose fields show what is provided there', async () => {
        const section: LabelledSectionComponent = TestBed.createComponent(LabelledSectionComponent).componentInstance;
        const dialogs: EntityDialogService = TestBed.inject(EntityDialogService);
        const labels: () => (string | undefined)[] = () => [...findDialog()?.querySelectorAll('label') ?? []]
            .map(label => label.textContent?.trim());

        void dialogs.create(TestBed.inject(LabelledTaskService), { injector: section.injector });
        await findInput('Comment');
        expect(labels()).toEqual(['Comment *']);
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();

        // without one, what the DialogService is provided in
        void dialogs.create(TestBed.inject(LabelledTaskService));
        await findInput('Note');
        expect(labels()).toEqual(['Note *']);
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
    });

    test('opens a form whose conditions and defaults read what the opener provides beside the values', async () => {
        const section: FirstYearSectionComponent = TestBed.createComponent(FirstYearSectionComponent).componentInstance;
        const dialogs: EntityDialogService = TestBed.inject(EntityDialogService);
        const labels: () => (string | undefined)[] = () => [...findDialog()?.querySelectorAll('label') ?? []]
            .map(label => label.textContent?.trim());

        void dialogs.create(TestBed.inject(BookingService), { injector: section.injector });
        const currency: HTMLInputElement = await findInput('Currency');
        expect(labels()).toEqual(['Opening balance *', 'Currency *']);
        expect(currency.value).toBe('CHF');
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();

        // without it, what the root knows: no first fiscal year
        void dialogs.create(TestBed.inject(BookingService));
        expect((await findInput('Currency')).value).toBe('EUR');
        expect(labels()).toEqual(['Currency *']);
        FormTestingUtilities.click(findDialog() ?? document, 'Cancel');
        await settle();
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