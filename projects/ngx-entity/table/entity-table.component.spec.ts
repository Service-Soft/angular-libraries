import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, inject, Injectable, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { faPause } from '@fortawesome/free-solid-svg-icons/faPause';
import { EntityClass, EntityCondition, Property } from '@service-soft/ngx-entity/entity';
import { EntityAction, EntityService } from '@service-soft/ngx-entity/service';
import { DialogSize } from '@service-soft/ui/dialog';
import { TableFilters } from '@service-soft/ui/table';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';

import { EntityBulkAction } from './entity-bulk-action.model';
import { EntityRowActionsComponent } from './entity-row-actions.component';
import { EntityTableColumnInput } from './entity-table-column.model';
import { EntityTableEdit } from './entity-table-edit.type';
import { EntityTableComponent } from './entity-table.component';

enum TaskStatus {
    OPEN = 'open',
    DONE = 'done'
}

class Task {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.string({ displayName: 'Status', enum: TaskStatus, enumLabels: { [TaskStatus.DONE]: 'Done' } })
    status!: TaskStatus;

    @Property.number({ displayName: 'Hours' })
    hours!: number;

    @Property.boolean({ displayName: 'Billable' })
    billable!: boolean;

    @Property.date({ displayName: 'Due' })
    dueAt!: Date;
}

type TaskFilter = { title: 'iLike', status: 'oneOf', billable: 'equals', hours: 'range' };
type TaskOrder = { title: true, dueAt: true };

@Injectable({ providedIn: 'root' })
class TaskService extends EntityService<Task, TaskFilter, TaskOrder> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';
    override readonly filter: TaskFilter = { title: 'iLike', status: 'oneOf', billable: 'equals', hours: 'range' };
    override readonly order: TaskOrder = { title: true, dueAt: true };
}

const TASK_JSON: object = { id: 'a1', title: 'Write the docs', status: 'done', hours: 1234.5, billable: true, dueAt: '2026-03-01T09:00:00.000Z' };

@Component({
    selector: 'ngx-host',
    template: `<ngx-entity-table #table label="Tasks" [service]="service" [columns]="columns()" [pageSize]="5" [edit]="edit()" [create]="create()"
        [createTitle]="createTitle()" [dialogSize]="dialogSize()" [dialogFullHeight]="dialogFullHeight()" [canCreate]="canCreate()" [canDelete]="canDelete()" [canUpdate]="canUpdate()" [canImport]="canImport()" [canExport]="canExport()" [actions]="rowActions().length > 0 ? rowActionsTemplate : undefined" [bulkActions]="bulkActions()" [deleteSelected]="deleteSelected()" [paginated]="paginated()" [(filters)]="filters" (changed)="changes = changes + 1">
        <button type="button" entityTableAction>Archive</button><p>The tasks of the team.</p></ngx-entity-table><ng-template #rowActionsTemplate let-task><ngx-entity-row-actions [actions]="rowActions()" [row]="task" /></ng-template>`,
    imports: [EntityTableComponent, EntityRowActionsComponent]
})
class HostComponent {
    readonly canImport: WritableSignal<boolean> = signal(false);
    readonly canExport: WritableSignal<boolean> = signal(false);
    readonly rowActions: WritableSignal<EntityAction<Task>[]> = signal([]);
    readonly bulkActions: WritableSignal<EntityBulkAction<Task>[]> = signal([]);
    readonly deleteSelected: WritableSignal<boolean> = signal(false);
    readonly service: TaskService = inject(TaskService);
    readonly columns: WritableSignal<EntityTableColumnInput<Task>[]> = signal(
        ['title', 'status', 'hours', 'billable', 'dueAt', { key: 'id', label: 'Code', value: task => task.id.toUpperCase() }]
    );

    readonly edit: WritableSignal<EntityTableEdit | undefined> = signal(undefined);
    readonly create: WritableSignal<EntityTableEdit | undefined> = signal(undefined);
    readonly canCreate: WritableSignal<boolean> = signal(false);
    readonly createTitle: WritableSignal<string | undefined> = signal(undefined);
    readonly dialogSize: WritableSignal<DialogSize | undefined> = signal(undefined);
    readonly dialogFullHeight: WritableSignal<boolean | undefined> = signal(undefined);
    readonly canDelete: WritableSignal<EntityCondition<Task>> = signal(false);
    readonly canUpdate: WritableSignal<EntityCondition<Task>> = signal(true);
    readonly table: Signal<EntityTableComponent<Task, TaskFilter, TaskOrder>> = viewChild.required('table');
    readonly paginated: WritableSignal<boolean> = signal(true);
    readonly filters: WritableSignal<TableFilters> = signal({});
    changes: number = 0;
}

// a page of its own for a task, which the table navigates to when it edits on pages.
@Component({ selector: 'ngx-task-page', template: '' })
class TaskPageComponent {}

async function render(
    setup: (host: HostComponent) => void = () => undefined
): Promise<[ComponentFixture<HostComponent>, HTMLElement, HttpTestingController, TestRequest]> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: ':id', component: TaskPageComponent }])]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    setup(fixture.componentInstance);
    const http: HttpTestingController = TestBed.inject(HttpTestingController);
    const request: TestRequest = await answer(fixture, http, [TASK_JSON]);
    return [fixture, fixture.nativeElement as HTMLElement, http, request];
}

// waits for the request of the table, answers it with the tasks, and returns it.
async function answer(fixture: ComponentFixture<HostComponent>, http: HttpTestingController, items: object[]): Promise<TestRequest> {
    // the table only becomes stable once its request is answered, so it can't be awaited before.
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    const request: TestRequest = http.expectOne(candidate => candidate.url === '/api/tasks');
    request.flush({ items, totalAmount: items.length });
    await fixture.whenStable();
    return request;
}

async function waitForFilter(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 350));
}

// the controls of the filters are found by their labels, which only screen readers read.
function findFilterControlId(root: HTMLElement, label: string): string | undefined {
    return [...root.querySelectorAll('label')].find(element => element.textContent?.trim() === label)?.htmlFor;
}

function findFilterInput(root: HTMLElement, label: string): HTMLInputElement | undefined {
    return root.querySelector<HTMLInputElement>(`input[id="${findFilterControlId(root, label)}"]`) ?? undefined;
}

// the native select of a ui-input-select, which takes what the browser chooses in it like what the user chooses in its
// list.
function findFilterSelect(root: HTMLElement, label: string): HTMLSelectElement | undefined {
    return root.querySelector<HTMLSelectElement>(`select[id="${findFilterControlId(root, label)}"]`) ?? undefined;
}

function findCells(root: HTMLElement): string[] {
    return [...root.querySelectorAll('tbody td span:last-child')].map(cell => cell.textContent?.trim() ?? '');
}

describe('EntityTableComponent', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
    });

    test('asks for the first page, and shows each column with the label and text from the decorators', async () => {
        const [, root] = await render();

        // without the popovers of the filters and the comments of angular's control flow
        const headers: string[] = [...root.querySelectorAll('th[ui-table-header-cell]')].map(header => [...header.childNodes]
            .filter(node => node.nodeName !== 'UI-POPOVER' && node.nodeType !== Node.COMMENT_NODE)
            .map(node => node.textContent ?? '')
            .join('')
            .trim());
        expect(headers).toEqual(['Title', 'Status', 'Hours', 'Billable', 'Due', 'Code']);
        expect(findCells(root)).toEqual(['Write the docs', 'Done', '1,234.5', 'Yes', 'Mar 1, 2026', 'A1']);
    });

    test('orders by the columns of the order config, and asks the server for that order', async () => {
        const [fixture, root, http] = await render();
        // the other buttons of the header open the filters
        const buttons: HTMLButtonElement[] = [...root.querySelectorAll<HTMLButtonElement>('thead button:not([popovertarget])')];
        expect(buttons.map(button => button.textContent?.trim())).toEqual(['Title', 'Due']);

        buttons[1]?.click();
        const request: TestRequest = await answer(fixture, http, [TASK_JSON]);
        expect(request.request.params.get('order')).toBe('{"dueAt":"ASC"}');
    });

    test('filters by the matches of the filter config, once the user stopped typing', async () => {
        const [fixture, root, http] = await render();
        const title: HTMLInputElement | undefined = findFilterInput(root, 'Filter Title');
        const billable: HTMLSelectElement | undefined = findFilterSelect(root, 'Filter Billable');
        // the controls of a multi select and a range are loaded first
        const [status, hoursFrom] = await vi.waitFor(async (): Promise<[HTMLSelectElement, HTMLInputElement]> => {
            await fixture.whenStable();
            const foundStatus: HTMLSelectElement | undefined = findFilterSelect(root, 'Filter Status');
            const foundHours: HTMLInputElement | undefined = root.querySelector<HTMLInputElement>('[role="group"][aria-label="Filter Hours"] input')
                ?? undefined;
            if (foundStatus == undefined || foundHours == undefined) {
                throw new Error('The filters did not render.');
            }
            return [foundStatus, foundHours];
        });
        // oneOf takes several members of an enum, by their labels, a member without one by its value
        expect(status.multiple).toBe(true);
        expect([...status.options].map(option => option.text.trim())).toEqual(expect.arrayContaining(['open', 'Done']));

        if (title != undefined && billable != undefined) {
            title.value = 'docs';
            title.dispatchEvent(new Event('input'));
            billable.value = '0';
            billable.dispatchEvent(new Event('change'));
        }
        status.value = '1';
        status.dispatchEvent(new Event('change'));
        hoursFrom.value = '1000';
        hoursFrom.dispatchEvent(new Event('input'));
        await waitForFilter();
        const request: TestRequest = await answer(fixture, http, []);
        expect(request.request.params.get('filter')).toBe('{"title":"docs","billable":true,"status":["done"],"hours":{"from":1000}}');
        expect(request.request.params.get('page')).toBe('1');
    });

    test('asks for the first page with the filters it starts with, and only once', async () => {
        const [, root, http, request] = await render(host => host.filters.set({ title: 'docs' }));

        expect(request.request.params.get('filter')).toBe('{"title":"docs"}');
        await waitForFilter();
        TestBed.tick();
        http.expectNone(candidate => candidate.url === '/api/tasks');
        expect(findFilterInput(root, 'Filter Title')?.value).toBe('docs');
    });

    test('asks for no page again when it is bound to new filters that are the same, like ones its host computes again', async () => {
        const [fixture, , http] = await render(host => host.filters.set({ title: 'docs' }));

        fixture.componentInstance.filters.set({ title: 'docs' });
        TestBed.tick();
        await waitForFilter();
        TestBed.tick();
        http.expectNone(candidate => candidate.url === '/api/tasks');
    });

    test('asks for no page again when its columns are computed again, like once the options of a cell loaded', async () => {
        const [fixture, , http] = await render();

        fixture.componentInstance.columns.set([...fixture.componentInstance.columns()]);
        TestBed.tick();
        await waitForFilter();
        TestBed.tick();
        http.expectNone(candidate => candidate.url === '/api/tasks');
    });

    test('shows the first page alone without pagination and filters when it isn\'t paginated', async () => {
        const [, root] = await render(host => host.paginated.set(false));

        expect(findCells(root)).toContain('Write the docs');
        expect(findFilterControlId(root, 'Filter Title')).toBeUndefined();
        expect(root.querySelector('ui-table-footer')).toBeNull();
    });

    test('loads the page again on reload', async () => {
        const [fixture, root, http] = await render();

        fixture.componentInstance.table().reload();
        await answer(fixture, http, [{ ...TASK_JSON, title: 'Write the README' }]);
        expect(findCells(root)[0]).toBe('Write the README');
    });

    test('says that the first page couldn\'t be loaded in place of saying that there are none', async () => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), ErrorHandlerTestingUtilities.provideErrorList([])]
        });
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        TestBed.inject(HttpTestingController).expectOne(candidate => candidate.url === '/api/tasks')
            // eslint-disable-next-line unicorn/no-null -- an answer without a body is null, as the browser hands it over
            .flush(null, { status: 503, statusText: 'Service Unavailable' });
        await fixture.whenStable();

        expect((fixture.nativeElement as HTMLElement).querySelector('tbody td')?.textContent.trim()).toBe('This list couldn\'t be loaded.');
    });

    test('keeps the last page when the next one couldn\'t be loaded, and hands the error to the error handler', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        // every error counts here, so the table gets the ResizeObserver of a browser, which its scroll region uses
        const removeResizeObservers: () => void = ResizeObserverTestingUtilities.addResizeObservers();
        onTestFinished(removeResizeObservers);
        const [fixture, root, http] = await render();
        const shown: string[] = findCells(root);

        fixture.componentInstance.table().reload();
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        // eslint-disable-next-line unicorn/no-null -- an answer without a body is null, as the browser hands it over
        http.expectOne(candidate => candidate.url === '/api/tasks').flush(null, { status: 503, statusText: 'Service Unavailable' });
        await fixture.whenStable();

        expect(errors).toEqual([expect.any(HttpErrorResponse)]);
        expect(findCells(root)).toEqual(shown);
    });

    test('edits on pages: a row at its id, a new entity at new, below the route of the table', async () => {
        const [fixture, root] = await render(host => {
            host.edit.set('page');
            host.canCreate.set(true);
        });
        const router: Router = TestBed.inject(Router);

        root.querySelector<HTMLButtonElement>('tbody button')?.click();
        await fixture.whenStable();
        expect(router.url).toBe('/a1');

        FormTestingUtilities.click(root, 'Create');
        await fixture.whenStable();
        expect(router.url).toBe('/new');
    });

    test('shows the actions of its content next to its buttons, and the rest of it below its label', async () => {
        const [, root] = await render(host => host.canCreate.set(true));
        expect([...root.querySelectorAll('ui-table-actions button')].map(button => button.textContent.trim())).toEqual(['Archive', 'Create']);
        expect(root.querySelector('ui-table-actions')?.textContent).not.toContain('The tasks of the team.');
        expect(root.textContent).toContain('The tasks of the team.');
    });
});

// an item of the menu of the actions of a row.
function findMenuItem(root: HTMLElement, label: string): HTMLButtonElement | undefined {
    return [...root.querySelectorAll<HTMLButtonElement>('ui-menu-item button')].find(button => button.textContent.trim() === label);
}

// the button above the table that opens the menu of what can be done with the selected entities.
function findBulkButton(root: HTMLElement): HTMLButtonElement | undefined {
    return [...root.querySelectorAll<HTMLButtonElement>('ngx-entity-bulk-actions button')].find(button => button.textContent.trim() === 'With selected');
}

// checks the checkboxes of the rows, all of them by default.
async function selectRows(fixture: ComponentFixture<HostComponent>, root: HTMLElement, amount?: number): Promise<void> {
    for (const checkbox of [...root.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')].slice(0, amount)) {
        checkbox.click();
    }
    await fixture.whenStable();
}

const OPEN_TASK_JSON: object = { ...TASK_JSON, id: 'b2', title: 'Fix the login', status: 'open' };

// the DialogService renders the dialogs into the body, so the tests find them there.
describe('EntityTableComponent with dialogs', () => {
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

    function findDialog(): HTMLDialogElement {
        const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (dialog == undefined) {
            throw new Error('No dialog is open.');
        }
        return dialog;
    }

    test('creates where create says, apart from where it edits', async () => {
        const [fixture, root] = await render(host => {
            host.edit.set('page');
            host.create.set('dialog');
            host.canCreate.set(true);
        });

        FormTestingUtilities.click(root, 'Create');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Create');
        });
        expect(TestBed.inject(Router).url).toBe('/');
        FormTestingUtilities.click(findDialog(), 'Cancel');
        await fixture.whenStable();
    });

    test('names the button that creates and the heading of its dialog by createTitle', async () => {
        const [fixture, root] = await render(host => {
            host.create.set('dialog');
            host.canCreate.set(true);
            host.createTitle.set('Add a task');
        });

        FormTestingUtilities.click(root, 'Add a task');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Add a task');
        });
        FormTestingUtilities.click(findDialog(), 'Cancel');
        await fixture.whenStable();
    });

    test('opens its dialogs as wide and as high as dialogSize and dialogFullHeight say', async () => {
        const [fixture, root] = await render(host => {
            host.create.set('dialog');
            host.canCreate.set(true);
            host.createTitle.set('Add a task');
            host.dialogSize.set('md');
            host.dialogFullHeight.set(true);
        });

        FormTestingUtilities.click(root, 'Add a task');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Add a task');
        });
        expect(findDialog().classList).toContain('max-w-lg');
        expect(findDialog().classList).toContain('h-full');
        FormTestingUtilities.click(findDialog(), 'Cancel');
        await fixture.whenStable();
    });

    test('edits the entity of an opened row in a dialog, and loads the page again once it is saved', async () => {
        const [fixture, root, http] = await render(host => host.edit.set('dialog'));

        root.querySelector<HTMLButtonElement>('tbody button')?.click();
        const title: HTMLInputElement = await vi.waitFor(() => {
            TestBed.tick();
            const label: HTMLLabelElement | undefined = [...findDialog().querySelectorAll('label')].find(candidate => candidate.textContent?.trim().startsWith('Title'));
            const input: HTMLElement | null = document.getElementById(label?.htmlFor ?? '');
            if (!(input instanceof HTMLInputElement)) {
                throw new TypeError('The form has no title field yet.');
            }
            return input;
        });
        expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Edit');
        title.value = 'Write the README';
        title.dispatchEvent(new Event('input'));
        TestBed.tick();

        FormTestingUtilities.click(findDialog(), 'Save');
        const request: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/tasks/a1' });
        expect(request.request.body).toEqual({ title: 'Write the README' });
        request.flush({ ...TASK_JSON, title: 'Write the README' });
        // the table reloads once the dialog closed with the saved task.
        await new Promise(resolve => setTimeout(resolve));
        await answer(fixture, http, [{ ...TASK_JSON, title: 'Write the README' }]);
        // the first value of a row that opens is the button that opens it.
        expect(root.querySelector('tbody button')?.textContent?.trim()).toBe('Write the README');
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('loads the entity of an opened row once for two clicks, and hands an error of it to the error handler', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        // every error counts here, so the table gets the ResizeObserver of a browser, which its scroll region uses
        onTestFinished(ResizeObserverTestingUtilities.addResizeObservers());
        const [fixture, root, http] = await render(host => {
            host.edit.set('dialog');
            vi.spyOn(host.service, 'loadBeforeEdit', 'get').mockReturnValue(true);
        });

        root.querySelector<HTMLButtonElement>('tbody button')?.click();
        root.querySelector<HTMLButtonElement>('tbody button')?.click();
        await new Promise(resolve => setTimeout(resolve));
        // eslint-disable-next-line unicorn/no-null -- an answer without a body is null, as the browser hands it over
        http.expectOne('/api/tasks/a1').flush(null, { status: 503, statusText: 'Service Unavailable' });
        await fixture.whenStable();

        await vi.waitFor(() => expect(errors).toEqual([expect.any(HttpErrorResponse)]));
        expect(document.querySelector('dialog[open]')).toBeNull();
    });

    test('neither loads the page again nor says it changed when the user closes the dialog of a row without a change', async () => {
        const [fixture, root] = await render(host => {
            host.edit.set('dialog');
            host.canDelete.set(true);
        });

        root.querySelector<HTMLButtonElement>('tbody button')?.click();
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Edit');
        });
        FormTestingUtilities.click(findDialog(), 'Cancel');
        await new Promise(resolve => setTimeout(resolve));
        await fixture.whenStable();

        expect(document.querySelector('dialog[open]')).toBeNull();
        // verify of afterEach fails on a request for the page
        expect(fixture.componentInstance.changes).toBe(0);
    });

    test('opens another row right after the dialog of one closed', async () => {
        const [, root] = await render(host => host.edit.set('dialog'));
        for (const _ of [1, 2]) {
            root.querySelector<HTMLButtonElement>('tbody button')?.click();
            await vi.waitFor(() => {
                TestBed.tick();
                expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Edit');
            });
            FormTestingUtilities.click(findDialog(), 'Cancel');
            await vi.waitFor(() => {
                TestBed.tick();
                expect(document.querySelector('dialog[open]')).toBeNull();
            }, { interval: 0 });
        }
    });

    test('deletes the entity of a row after asking, with a button named by its row', async () => {
        const [fixture, root, http] = await render(host => host.canDelete.set(true));
        const button: HTMLButtonElement | undefined = root.querySelector<HTMLButtonElement>('button[aria-label="Delete Write the docs"]') ?? undefined;
        // an icon, which the name says
        expect(button?.textContent?.trim()).toBe('');
        expect(button?.querySelector('svg')).not.toBeNull();

        button?.click();
        await vi.waitFor(() => findDialog());
        FormTestingUtilities.click(findDialog(), 'Delete');
        await new Promise(resolve => setTimeout(resolve));
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        // the table reloads once the task is deleted.
        await new Promise(resolve => setTimeout(resolve));
        await answer(fixture, http, []);
        expect(root.querySelector('tbody')?.textContent).toContain('Nothing found.');
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('deletes from a row that opens in a dialog as well, without opening it', async () => {
        const [fixture, root, http] = await render(host => {
            host.edit.set('dialog');
            host.canDelete.set(true);
        });

        root.querySelector<HTMLButtonElement>('button[aria-label="Delete Write the docs"]')?.click();
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Delete this?');
        });
        // only the question, not the dialog of the row
        expect(document.querySelectorAll('dialog[open]')).toHaveLength(1);
        FormTestingUtilities.click(findDialog(), 'Delete');
        await new Promise(resolve => setTimeout(resolve));
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        await new Promise(resolve => setTimeout(resolve));
        await answer(fixture, http, []);
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('shows the icon of the only action of a row in place of its label, named by the row', async () => {
        const paused: string[] = [];
        const [, root] = await render(host => host.rowActions.set([{ label: 'Pause', icon: faPause, run: task => paused.push(task.id) }]));

        const pause: HTMLButtonElement | undefined = root.querySelector<HTMLButtonElement>('button[aria-label="Pause Write the docs"]') ?? undefined;
        expect(pause?.textContent?.trim()).toBe('');
        expect(pause?.querySelector('svg')).not.toBeNull();
        pause?.click();
        await vi.waitFor(() => expect(paused).toEqual(['a1']));
    });

    test('shows two actions of a row of ngx-entity-row-actions as buttons, with their icons', async () => {
        const [, root] = await render(host => host.rowActions.set([
            { label: 'Pause', icon: faPause, run: () => undefined },
            { label: 'Finish', run: () => undefined }
        ]));
        const buttons: HTMLButtonElement[] = [...root.querySelectorAll<HTMLButtonElement>('tbody tr:first-child td:last-child button')];
        expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual(['Pause Write the docs', 'Finish Write the docs']);
        expect(buttons.map(button => button.textContent.trim())).toEqual(['', 'Finish']);
        expect(root.querySelector('tbody ui-menu')).toBeNull();
    });

    test('runs an action of a row of ngx-entity-row-actions from the menu of three or more, after its question, and loads the page again', async () => {
        onTestFinished(PopoverTestingUtilities.addPopovers());
        const reopened: string[] = [];
        const [fixture, root, http] = await render(host => host.rowActions.set([
            {
                label: 'Reopen',
                run: task => reopened.push(task.id),
                enabled: task => task.status === TaskStatus.DONE,
                confirm: { title: 'Reopen the task?' },
                after: 'reload'
            },
            { label: task => task.billable ? 'Finish' : 'Close', run: () => undefined, enabled: task => task.status !== TaskStatus.DONE },
            { label: 'Archive', run: () => undefined }
        ]));
        // one button for all of them, named by the row
        expect(root.querySelectorAll('tbody tr:first-child td:last-child button[aria-label="Actions Write the docs"]')).toHaveLength(1);
        expect(findMenuItem(root, 'Finish')?.disabled).toBe(true);

        findMenuItem(root, 'Reopen')?.click();
        await vi.waitFor(() => expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Reopen the task?'));
        FormTestingUtilities.click(findDialog(), 'Reopen');
        await new Promise(resolve => setTimeout(resolve));
        expect(reopened).toEqual(['a1']);
        await answer(fixture, http, [{ ...TASK_JSON, status: 'open' }]);
        expect(findMenuItem(root, 'Reopen')?.disabled).toBe(true);
        expect(findMenuItem(root, 'Finish')?.disabled).toBe(false);
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('asks the question an action has for the entity of a row, in its color and with its cancel label, runs it right away for one it has none for, and names its buttons by name', async () => {
        const finished: string[] = [];
        const [fixture, root, http] = await render(host => host.rowActions.set([
            {
                label: 'Finish',
                run: task => finished.push(task.id),
                name: task => `Finish the task ${task.title}`,
                confirm: task => task.billable ? { title: `Finish ${task.title}?`, cancelLabel: 'Keep it open', color: 'error' } : undefined
            }
        ]));
        fixture.componentInstance.table().reload();
        await answer(fixture, http, [TASK_JSON, { ...TASK_JSON, id: 'b2', title: 'Fix the login', billable: false }]);

        root.querySelector<HTMLButtonElement>('button[aria-label="Finish the task Fix the login"]')?.click();
        await new Promise(resolve => setTimeout(resolve));
        expect(finished).toEqual(['b2']);

        root.querySelector<HTMLButtonElement>('button[aria-label="Finish the task Write the docs"]')?.click();
        await vi.waitFor(() => expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Finish Write the docs?'));
        const confirm: HTMLButtonElement | undefined = [...findDialog().querySelectorAll('button')].find(button => button.textContent.trim() === 'Finish');
        expect(confirm?.className).toContain('bg-error');
        expect([...findDialog().querySelectorAll('button')].map(button => button.textContent.trim())).toContain('Keep it open');
        confirm?.click();
        await new Promise(resolve => setTimeout(resolve));
        expect(finished).toEqual(['b2', 'a1']);
    });

    test('has no button that deletes the entity of a row canDelete refuses', async () => {
        const [, root] = await render(host => host.canDelete.set(task => task.status !== TaskStatus.DONE));
        expect(root.querySelector('button[aria-label="Delete Write the docs"]')).toBeNull();
    });

    test('opens a row canUpdate refuses read-only, and deletes it from the dialog when canDelete allows it', async () => {
        const [fixture, root, http] = await render(host => {
            host.edit.set('dialog');
            host.canUpdate.set(task => task.status !== TaskStatus.DONE);
            host.canDelete.set(task => task.id === 'a1');
        });

        root.querySelector<HTMLButtonElement>('tbody button')?.click();
        const title: HTMLInputElement = await vi.waitFor(() => {
            TestBed.tick();
            const input: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(findDialog(), 'Title');
            if (input == undefined) {
                throw new TypeError('The form has no title field yet.');
            }
            return input;
        });
        expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Details');
        expect(title.readOnly).toBe(true);
        // the buttons with a text, not the icon of the date field
        expect([...findDialog().querySelectorAll('button')].map(button => button.textContent.trim()).filter(text => text !== ''))
            .toEqual(['Delete', 'Close']);

        FormTestingUtilities.click(findDialog(), 'Delete');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Delete this?');
        });
        FormTestingUtilities.click(findDialog(), 'Delete');
        await new Promise(resolve => setTimeout(resolve));
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));
        // the dialog closes, and the table reloads without the task.
        await new Promise(resolve => setTimeout(resolve));
        await answer(fixture, http, []);
        expect(document.querySelector('dialog[open]')).toBeNull();
        expect(root.querySelector('tbody')?.textContent).toContain('Nothing found.');
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('imports the json file the user chose at the import route, and loads the page again', async () => {
        const [fixture, root, http] = await render(host => host.canImport.set(true));
        const input: HTMLInputElement | null = root.querySelector('input[type="file"]');
        const file: File = new File(['[{ "title": "Imported" }]'], 'tasks.json', { type: 'application/json' });
        expect(input?.accept).toBe('application/json,.json');
        // jsdom has no file picker, so the file is set the way choosing it does.
        Object.defineProperty(input, 'files', { value: [file] });

        input?.dispatchEvent(new Event('change'));
        const request: TestRequest = http.expectOne({ method: 'POST', url: '/api/tasks/import' });
        expect(request.request.body instanceof FormData && request.request.body.get('import')).toBe(file);
        request.flush([{ id: 'b2', title: 'Imported' }]);
        await new Promise(resolve => setTimeout(resolve));
        await answer(fixture, http, [TASK_JSON, { id: 'b2', title: 'Imported' }]);
        expect(findCells(root)).toContain('Imported');
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('makes the rows selectable to export them, and waits for a selection', async () => {
        const [fixture, root] = await render(host => host.canExport.set(true));
        const exportCsv: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Export as CSV');
        expect(exportCsv?.disabled).toBe(true);

        root.querySelector<HTMLInputElement>('tbody input[type="checkbox"]')?.click();
        await fixture.whenStable();
        expect(exportCsv?.disabled).toBe(false);
    });

    test('runs an action with the selected entities it applies to, empties the selection and loads the page again', async () => {
        onTestFinished(PopoverTestingUtilities.addPopovers());
        const finished: string[][] = [];
        const [fixture, root, http] = await render(host => host.bulkActions.set([{ label: 'Finish', run: tasks => finished.push(tasks.map(task => task.id)), appliesTo: task => task.status !== TaskStatus.DONE }]));
        fixture.componentInstance.table().reload();
        await answer(fixture, http, [TASK_JSON, OPEN_TASK_JSON]);
        // the action makes the rows selectable, and its menu waits for a selection
        expect(findBulkButton(root)?.disabled).toBe(true);
        expect(findBulkButton(root)?.getAttribute('aria-haspopup')).toBe('menu');

        await selectRows(fixture, root, 1);
        expect(findBulkButton(root)?.disabled).toBe(false);
        // it doesn't apply to the done task
        expect(findMenuItem(root, 'Finish')?.disabled).toBe(true);

        await selectRows(fixture, root);
        findMenuItem(root, 'Finish')?.click();
        await new Promise(resolve => setTimeout(resolve));
        expect(finished).toEqual([['b2']]);
        await answer(fixture, http, [TASK_JSON, OPEN_TASK_JSON]);
        expect(findBulkButton(root)?.disabled).toBe(true);
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('deletes the selected entities canDelete allows after asking once, with an item in the color of errors', async () => {
        onTestFinished(PopoverTestingUtilities.addPopovers());
        const [fixture, root, http] = await render(host => {
            host.deleteSelected.set(true);
            host.canDelete.set(task => task.status !== TaskStatus.DONE);
        });
        fixture.componentInstance.table().reload();
        await answer(fixture, http, [TASK_JSON, OPEN_TASK_JSON, { ...OPEN_TASK_JSON, id: 'c3', title: 'Plan the release' }]);
        await selectRows(fixture, root);
        expect(findMenuItem(root, 'Delete')?.className).toContain('text-error');

        findMenuItem(root, 'Delete')?.click();
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe('Delete the selected entries?');
        });
        FormTestingUtilities.click(findDialog(), 'Delete');
        await new Promise(resolve => setTimeout(resolve));
        // one after another, without the done task
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/b2' }));
        await new Promise(resolve => setTimeout(resolve));
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/c3' }));
        await new Promise(resolve => setTimeout(resolve));
        await answer(fixture, http, [TASK_JSON]);
        expect(document.querySelector('dialog[open]')).toBeNull();
        expect(fixture.componentInstance.changes).toBe(1);
    });

    test('sends an error of an action with the selected entities to the ErrorHandler, and loads the page again', async () => {
        onTestFinished(PopoverTestingUtilities.addPopovers());
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        // every error counts here, so the table gets the ResizeObserver of a browser, which its scroll region uses
        onTestFinished(ResizeObserverTestingUtilities.addResizeObservers());
        const failure: Error = new Error('The server is down.');
        const [fixture, root, http] = await render(host => host.bulkActions.set([{ label: 'Archive', run: () => Promise.reject(failure) }]));
        await selectRows(fixture, root);

        findMenuItem(root, 'Archive')?.click();
        await new Promise(resolve => setTimeout(resolve));
        expect(errors).toEqual([failure]);
        await answer(fixture, http, [TASK_JSON]);
        expect(fixture.componentInstance.changes).toBe(1);
    });
});

type ProjectScope = { projectId: string };

// the tasks of a project are listed and created below it, and read, changed and deleted at their own urls.
@Injectable({ providedIn: 'root' })
class ProjectTaskService extends EntityService<Task, TaskFilter, TaskOrder, ProjectScope> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';

    protected override resolveCollectionUrl(scope: ProjectScope | undefined): string {
        return scope == undefined ? this.baseUrl : `/api/projects/${scope.projectId}/tasks`;
    }
}

@Component({
    selector: 'ngx-scoped-host',
    template: '<ngx-entity-table label="Tasks" [service]="service" [scope]="{ projectId: projectId() }" [columns]="columns" canImport />',
    imports: [EntityTableComponent]
})
class ScopedHostComponent {
    readonly service: ProjectTaskService = inject(ProjectTaskService);
    readonly projectId: WritableSignal<string> = signal('p1');
    readonly columns: EntityTableColumnInput<Task>[] = ['title'];
}

describe('EntityTableComponent with a scope', () => {
    afterEach(() => TestBed.inject(HttpTestingController).verify());

    // waits for the request of the table at a url, and answers it with the tasks.
    async function answerAt(fixture: ComponentFixture<ScopedHostComponent>, url: string, items: object[]): Promise<void> {
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        TestBed.inject(HttpTestingController).expectOne(candidate => candidate.url === url)
            .flush({ items, totalAmount: items.length });
        await fixture.whenStable();
    }

    test('lists and imports below its scope, and loads again when it changes', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const fixture: ComponentFixture<ScopedHostComponent> = TestBed.createComponent(ScopedHostComponent);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        await answerAt(fixture, '/api/projects/p1/tasks', [TASK_JSON]);

        fixture.componentInstance.projectId.set('p2');
        await answerAt(fixture, '/api/projects/p2/tasks', []);
        expect(findCells(root)).not.toContain('Write the docs');

        const input: HTMLInputElement | null = root.querySelector('input[type="file"]');
        Object.defineProperty(input, 'files', { value: [new File(['[]'], 'tasks.json', { type: 'application/json' })] });
        input?.dispatchEvent(new Event('change'));
        http.expectOne({ method: 'POST', url: '/api/projects/p2/tasks/import' }).flush([TASK_JSON]);
        await new Promise(resolve => setTimeout(resolve));
        await answerAt(fixture, '/api/projects/p2/tasks', [TASK_JSON]);
        expect(findCells(root)).toContain('Write the docs');
    });
});