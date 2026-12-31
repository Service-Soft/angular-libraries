// the routes of EntityRouteUtilities, with the page loaded like an app loads it. Its dialogs render into the body.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, ErrorHandler, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { EntityClass, Property } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { EntityRouteOptions, EntityRouteOptionsFactory, EntityRouteUtilities } from '@service-soft/ngx-entity/routes';
import { EntityService } from '@service-soft/ngx-entity/service';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FilterConfig, OrderConfig } from 'zibri-contract';

// like a field that loads the task again, after somebody else changed it.
@Component({
    selector: 'ngx-reload-field',
    template: '<button type="button" (click)="entity.set({ id: \'a1\', title: \'Write the README\' })">Reload</button>'
})
class ReloadFieldComponent extends BaseEntityFieldDirective<Task, unknown> {}

class Task {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true })
    id!: string;

    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.custom({ displayName: 'Server', component: async () => await Promise.resolve(ReloadFieldComponent) })
    server?: unknown;
}

@Injectable({ providedIn: 'root' })
class TaskService extends EntityService<Task> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';
}

// the tasks of a project are created below it.
@Injectable({ providedIn: 'root' })
class ProjectTaskService extends EntityService<Task, FilterConfig<Task>, OrderConfig<Task>, { projectId: string }> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';

    protected override resolveCollectionUrl(scope: { projectId: string } | undefined): string {
        return scope == undefined ? this.baseUrl : `/api/projects/${scope.projectId}/tasks`;
    }
}

// what the user may do, like the auth service of an app.
@Injectable({ providedIn: 'root' })
class PermissionsService {
    mayUpdate: boolean = false;
}

// the page of the table, which the pages go back to.
@Component({ selector: 'ngx-tasks', template: '<p>The tasks</p>' })
class TasksComponent {}

const TASK: Task = { id: 'a1', title: 'Write the docs' };

async function open(
    url: string,
    options: EntityRouteOptions<Task> | EntityRouteOptionsFactory<Task> = { editTitle: 'Edit task' }
): Promise<[RouterTestingHarness, HttpTestingController]> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([{ path: 'tasks', children: [{ path: '', component: TasksComponent }, ...EntityRouteUtilities.resolveRoutes(TaskService, options)] }])
        ]
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create();
    void harness.navigateByUrl(url);
    return [harness, TestBed.inject(HttpTestingController)];
}

// the page and its fields load their code first.
async function findInput(root: HTMLElement, label: string): Promise<HTMLInputElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const element: HTMLLabelElement | undefined = [...root.querySelectorAll('label')].find(candidate => candidate.textContent?.trim().startsWith(label));
        const input: HTMLElement | null = document.getElementById(element?.htmlFor ?? '');
        if (!(input instanceof HTMLInputElement)) {
            throw new TypeError(`No input labelled "${label}".`);
        }
        return input;
    });
}

async function type(root: HTMLElement, label: string, text: string): Promise<void> {
    const input: HTMLInputElement = await findInput(root, label);
    input.value = text;
    input.dispatchEvent(new Event('input'));
    TestBed.tick();
}

async function waitForUrl(url: string): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect(TestBed.inject(Router).url).toBe(url);
    });
}

describe('EntityPageComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('creates an entity at new, and goes back to the table once it is saved', async () => {
        const [harness, http] = await open('/tasks/new');
        await type(harness.routeNativeElement ?? document.body, 'Title', 'Ship the release');
        // the heading of the page
        expect(FormTestingUtilities.getText(harness.routeNativeElement ?? document.body, 'h1')).toBe('Create');

        FormTestingUtilities.click(harness.routeNativeElement ?? document.body, 'Save');
        const request: TestRequest = await vi.waitFor(() => http.expectOne({ method: 'POST', url: '/api/tasks' }));
        expect(request.request.body).toEqual({ title: 'Ship the release' });
        request.flush({ ...TASK, title: 'Ship the release' });

        await waitForUrl('/tasks');
    });

    test('creates an entity below the scope its options make of the params of the routes above it', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([
                    {
                        path: 'projects/:projectId/tasks',
                        children: [
                            { path: '', component: TasksComponent },
                            ...EntityRouteUtilities.resolveRoutes(ProjectTaskService, { scope: params => ({ projectId: params['projectId'] }) })
                        ]
                    }
                ])
            ]
        });
        const harness: RouterTestingHarness = await RouterTestingHarness.create();
        void harness.navigateByUrl('/projects/p1/tasks/new');
        await type(harness.routeNativeElement ?? document.body, 'Title', 'Ship the release');

        FormTestingUtilities.click(harness.routeNativeElement ?? document.body, 'Save');
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        await vi.waitFor(() => http.expectOne({ method: 'POST', url: '/api/projects/p1/tasks' })).then(request => request.flush(TASK));

        await waitForUrl('/projects/p1/tasks');
    });

    test('edits the entity of its id, with the title of its route, and asks before the changes are lost', async () => {
        const [harness, http] = await open('/tasks/a1');
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });
        expect((await findInput(page, 'Title')).value).toBe('Write the docs');
        expect(FormTestingUtilities.getText(page, 'h1')).toBe('Edit task');
        expect(page.querySelector('[aria-label="Unsaved changes"]')).toBeNull();
        await type(page, 'Title', 'Write the README');
        // the back button warns of the changes, and the editor has no button that cancels besides it
        expect(page.querySelector('[aria-label="Unsaved changes"]')).not.toBeNull();
        expect([...page.querySelectorAll('button')].some(button => button.textContent.trim() === 'Cancel')).toBe(false);

        FormTestingUtilities.click(page, 'Back');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(document.querySelector('dialog[open] h2')?.textContent).toBe('Discard your changes?');
        });
        FormTestingUtilities.click(document.querySelector('dialog[open]') ?? document, 'Keep editing');
        await new Promise(resolve => setTimeout(resolve));
        expect(TestBed.inject(Router).url).toBe('/tasks/a1');

        FormTestingUtilities.click(page, 'Save');
        const request: TestRequest = await vi.waitFor(() => http.expectOne({ method: 'PATCH', url: '/api/tasks/a1' }));
        expect(request.request.body).toEqual({ title: 'Write the README' });
        request.flush({ ...TASK, title: 'Write the README' });
        // saved, so leaving asks nothing
        await waitForUrl('/tasks');
    });

    test('takes the entity a field replaced the values with as saved, so leaving asks nothing', async () => {
        const [harness, http] = await open('/tasks/a1');
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });
        await type(page, 'Title', 'Something else');

        FormTestingUtilities.click(page, 'Reload');
        TestBed.tick();
        expect((await findInput(page, 'Title')).value).toBe('Write the README');
        FormTestingUtilities.click(page, 'Back');
        await waitForUrl('/tasks');
    });

    test('makes its heading and the title of its tab of the entity, when its route says so', async () => {
        const [harness, http] = await open('/tasks/a1', { editTitle: task => `Edit ${task.title}` });
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(harness.routeNativeElement ?? document.body, 'h1')).toBe('Edit Write the docs');
        });
        expect(TestBed.inject(Title).getTitle()).toBe('Edit Write the docs');
    });

    test('shows a spinner while the entity loads, and goes back when it can\'t be loaded', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }] });
        const [harness, http] = await open('/tasks/a1');
        const request: TestRequest = await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' }));
        TestBed.tick();
        expect(harness.routeNativeElement?.querySelector('ui-spinner')).not.toBeNull();

        request.flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });
        await waitForUrl('/tasks');
        expect(errors).toHaveLength(1);
    });

    test('shows an entity canUpdate refuses read-only, and goes back without asking', async () => {
        // its title says it is edited, which the heading and the tab of an entity that only shows don't
        const [harness, http] = await open('/tasks/a1', { editTitle: 'Edit task', canUpdate: task => task.title !== TASK.title });
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });
        expect((await findInput(page, 'Title')).readOnly).toBe(true);
        expect(FormTestingUtilities.getText(page, 'h1')).toBe('Details');
        expect(TestBed.inject(Title).getTitle()).toBe('Details');
        expect(page.querySelector('button[type="submit"]')).toBeNull();

        FormTestingUtilities.click(page, 'Back');
        await waitForUrl('/tasks');
    });

    test('deletes the entity canDelete allows after asking, also with changes, and goes back to the table', async () => {
        const [harness, http] = await open('/tasks/a1', { canDelete: true });
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });
        await type(page, 'Title', 'Something else');

        FormTestingUtilities.click(page, 'Delete');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(document.querySelector('dialog[open] h2')?.textContent).toBe('Delete this?');
        });
        FormTestingUtilities.click(document.querySelector('dialog[open]') ?? document, 'Delete');
        HttpTestingUtilities.flushNoContent(await vi.waitFor(() => http.expectOne({ method: 'DELETE', url: '/api/tasks/a1' })));
        // the changes are gone with the entity, so leaving asks nothing
        await waitForUrl('/tasks');
    });

    test('shows the entity as the server has it after an action that reloads it, read-only when canUpdate refuses it now', async () => {
        const [harness, http] = await open('/tasks/a1', {
            canUpdate: task => task.title === TASK.title,
            actions: [{ label: 'Finish', run: () => undefined, after: 'reload' }]
        });
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });
        expect((await findInput(page, 'Title')).readOnly).toBe(false);

        FormTestingUtilities.click(page, 'Finish');
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush({ ...TASK, title: 'Done' }));

        await vi.waitFor(async () => {
            const input: HTMLInputElement = await findInput(page, 'Title');
            expect(input.value).toBe('Done');
            expect(input.readOnly).toBe(true);
        });
        expect(TestBed.inject(Router).url).toBe('/tasks/a1');
    });

    test('offers what a function of the options makes in the injection context of the route', async () => {
        const [harness, http] = await open('/tasks/a1', () => ({ canUpdate: inject(PermissionsService).mayUpdate, editTitle: task => task.title }));
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });

        expect((await findInput(page, 'Title')).readOnly).toBe(true);
        expect(page.querySelector('button[type="submit"]')).toBeNull();
    });

    test('asks the function of the options again each time the page opens, like for a user who logged in since', async () => {
        const [harness, http] = await open('/tasks/a1', () => ({ canUpdate: inject(PermissionsService).mayUpdate }));
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        expect((await findInput(document.body, 'Title')).readOnly).toBe(true);

        void harness.navigateByUrl('/tasks');
        await waitForUrl('/tasks');
        TestBed.inject(PermissionsService).mayUpdate = true;
        void harness.navigateByUrl('/tasks/a1');
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));

        await vi.waitFor(async () => expect((await findInput(document.body, 'Title')).readOnly).toBe(false));
    });

    test('goes back to the table after an action that closes the editor', async () => {
        const [harness, http] = await open('/tasks/a1', { actions: [{ label: 'Archive', run: () => undefined, after: 'close' }] });
        await vi.waitFor(() => http.expectOne({ method: 'GET', url: '/api/tasks/a1' })).then(request => request.flush(TASK));
        const page: HTMLElement = await vi.waitFor(() => {
            TestBed.tick();
            return harness.routeNativeElement ?? document.body;
        });
        await findInput(page, 'Title');

        FormTestingUtilities.click(page, 'Archive');
        await waitForUrl('/tasks');
    });
});