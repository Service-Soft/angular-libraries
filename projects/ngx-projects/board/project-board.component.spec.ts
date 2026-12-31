import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PROJECT_BOARD_ROUTE, provideProjectsConfig } from '@service-soft/ngx-projects/api';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody, PROJECT_BOARD_WEBSOCKET_EVENT, ProjectColumnModel, ProjectRole, TaskModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { BOARD, IDS, PHOTOS, PRIVACY, PROJECTS_BASE_URL, TEXTS, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectBoardComponent } from './project-board.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-board [projectId]="projectId" />',
    imports: [ProjectBoardComponent]
})
class HostComponent {
    readonly projectId: string = IDS.website;
}

let websocket: FakeWebsocket;
// the errors the ErrorHandler of the app got.
let errors: unknown[];

async function render(answers: Record<string, FakeAnswer> = ProjectsBackendUtilities.getAnswers()): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    const requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function findColumns(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-board section')].map(section => ProjectsTestingUtilities.getText(section.querySelector('h3')));
}

function findCards(root: HTMLElement): string[][] {
    return [...root.querySelectorAll('ui-board section ul.cdk-drop-list')].map(list => {
        return [...list.querySelectorAll(':scope > li')].map(card => ProjectsTestingUtilities.getText(card.querySelector('a')));
    });
}

// the forms that show on the board, not in a dialog over it.
function findForms(root: HTMLElement): HTMLFormElement[] {
    return [...root.querySelectorAll('form')].filter(form => form.closest('ui-dialog') == undefined);
}

// waits for the form of ngx-entity the board opens over it, which loads its code first.
async function openForm(fixture: ComponentFixture<HostComponent>): Promise<HTMLDialogElement> {
    return await vi.waitFor(async () => {
        await ProjectsTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (dialog?.querySelector('input[name="name"]') == undefined) {
            throw new Error('The form did not open.');
        }
        return dialog;
    });
}

function pushChange(data: object): void {
    websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, data);
}

describe('ProjectBoardComponent', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-11-26T12:00:00.000Z'));
        websocket = ProjectsBackendUtilities.createWebsocket();
        errors = [];
        TestBed.configureTestingModule({
            providers: [...ProjectsTestingUtilities.getProviders(websocket), ErrorHandlerTestingUtilities.provideErrorList(errors)]
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        // the dialogs of ngx-entity are attached to the document
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('subscribes to the board before it loads it, and shows its columns with the tasks as cards', async () => {
        const [, root, requests] = await render();

        expect(websocket.sent.map(sent => sent.event)).toEqual(['projects:subscribe']);
        expect(websocket.sent[0]?.message).toEqual({ headers: {}, body: { projectId: IDS.website } });
        expect(ProjectsTestingUtilities.getText(root.querySelector('h2'))).toBe('Website');
        expect(requests.map(request => request.request.url)).toContain(`${PROJECTS_BASE_URL}/${IDS.website}/board`);
        expect(findColumns(root)).toEqual(['To do', 'Doing', 'Done']);
        expect(findCards(root)).toEqual([
            ['Write the texts of the services pages', 'Replace the team photos', 'Update the imprint'],
            ['Check the privacy policy'],
            ['Set up the hosting']
        ]);
        // the content of each card, without the menu of its handle
        const cards: Element[] = [...root.querySelectorAll('ui-board li[data-board-focus] > div')];
        expect(ProjectsTestingUtilities.getText(cards[0])).toBe('Write the texts of the services pages Due 03/01/2027 Assigned to Jane Doe Content');
        expect(ProjectsTestingUtilities.getText(cards[1])).toBe('Replace the team photos Assigned to John Smith and Grace Miller Design');
        expect(ProjectsTestingUtilities.getText(cards[2])).toBe('Update the imprint Part of Write the texts of the services pages');
        expect(ProjectsTestingUtilities.getText(cards[3])).toBe('Check the privacy policy Due 11/20/2026 Overdue Bug');
        expect(root.querySelector(`a[href="/projects/${IDS.website}/tasks/${IDS.texts}"]`)).not.toBeNull();
        // the column of done tasks says so in text, not only by its color
        expect(ProjectsTestingUtilities.getText(root.querySelectorAll('ui-board section')[2]?.querySelector('ui-badge'))).toBe('Done');
    });

    test('moves a task by keyboard in one request, and shows it moved before the api answered', async () => {
        const [fixture, root] = await render();
        const handle: HTMLButtonElement = DomTestingUtilities.findButton(root, 'Move Replace the team photos');
        handle.focus();

        handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }));
        await ProjectsTestingUtilities.render(fixture);

        expect(findCards(root)[1]).toEqual(['Check the privacy policy', 'Replace the team photos']);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/tasks/${IDS.photos}/move` });
        expect(request.request.body).toEqual({ columnId: IDS.doing, afterTaskId: IDS.privacy });
        const moved: TaskModel = { ...PHOTOS, columnId: IDS.doing, position: 2 };
        request.flush(moved);
        await ProjectsTestingUtilities.settle(fixture, {});

        expect(findCards(root)[1]).toEqual(['Check the privacy policy', 'Replace the team photos']);
        expect(document.activeElement).toBe(DomTestingUtilities.findButton(root, 'Move Replace the team photos'));
        expect(root.querySelector('ui-board [role="status"]')?.textContent.trim()).toBe('Replace the team photos moved to Doing, position 2 of 2.');
    });

    test('hands a move the api refuses to the error handler, and shows the board as the api has it', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'Move Check the privacy policy')
            .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true }));
        await ProjectsTestingUtilities.render(fixture);
        const message: string = 'The project is archived.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(errors).toEqual([expect.objectContaining({ status: 409, error: body })]);
        expect(root.querySelector('ngx-project-board > div > p[role="status"]')?.textContent.trim()).toBe('The task couldn\'t be moved. The board shows it where it is.');
        expect(findCards(root)[1]).toEqual(['Check the privacy policy']);
    });

    test('follows the changes of others live: a moved task, a new column and a deleted task', async () => {
        const [fixture, root] = await render();

        pushChange({ type: 'task-moved', projectId: IDS.website, task: { ...TEXTS, columnId: IDS.done, position: 0 } });
        const review: ProjectColumnModel = { id: 'c3000000-0000-4000-8000-000000000004', tenantId: WEBSITE.tenantId, projectId: IDS.website, name: 'Review', position: 2.5, isDone: false };
        pushChange({ type: 'column-created', projectId: IDS.website, column: review });
        pushChange({ type: 'task-deleted', projectId: IDS.website, taskId: IDS.privacy });
        // a change of another board changes nothing
        pushChange({ type: 'task-deleted', projectId: IDS.internal, taskId: IDS.photos });
        await ProjectsTestingUtilities.settle(fixture, {});

        expect(findColumns(root)).toEqual(['To do', 'Doing', 'Review', 'Done']);
        expect(findCards(root)).toEqual([
            ['Replace the team photos', 'Update the imprint'],
            [],
            [],
            ['Write the texts of the services pages', 'Set up the hosting']
        ]);
    });

    test('loads the board again when the websocket couldn\'t send what it missed', async () => {
        const [fixture, root] = await render();
        // a message the websocket received, whose seq it connects again with
        pushChange({ type: 'task-deleted', projectId: IDS.internal, taskId: IDS.photos });
        websocket.drop();
        websocket.replaysIncompletely = true;
        websocket.restore();
        await ProjectsTestingUtilities.render(fixture);

        const requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, {
            ...ProjectsBackendUtilities.getAnswers(),
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/board`]: { status: 200, body: { ...BOARD, tasks: [PRIVACY] } }
        });

        expect(requests.map(request => request.request.url)).toEqual([`${PROJECTS_BASE_URL}/${IDS.website}/board`]);
        expect(findCards(root)).toEqual([[], ['Check the privacy policy'], []]);
    });

    test('loads the board and adds a column with the config of its route, over the one of the app', async () => {
        const sectionUrl: string = '/api/section/projects';
        // the answers of the fixtures, at the url of the route
        const answers: Record<string, FakeAnswer> = Object.fromEntries(Object.entries(ProjectsBackendUtilities.getAnswers())
            .map(([key, answer]) => [key.replace(PROJECTS_BASE_URL, sectionUrl), answer]));
        TestBed.configureTestingModule({
            providers: [provideRouter([{ path: 'section', providers: [provideProjectsConfig({ baseUrl: sectionUrl })], component: HostComponent }])]
        });
        const harness: RouterTestingHarness = await RouterTestingHarness.create();
        document.body.append(harness.fixture.nativeElement as HTMLElement);
        await harness.navigateByUrl('/section');
        const requests: TestRequest[] = await ProjectsTestingUtilities.settle(harness.fixture, answers);
        const root: HTMLElement = harness.fixture.nativeElement as HTMLElement;
        expect(requests.map(request => request.request.url)).toContain(`${sectionUrl}/${IDS.website}/board`);
        expect(findColumns(root)).toHaveLength(3);

        // the form of the dialog saves with the ProjectColumnService of the board
        DomTestingUtilities.findButton(root, 'Add a column').click();
        const dialog: HTMLDialogElement = await vi.waitFor(async () => {
            await ProjectsTestingUtilities.render(harness.fixture);
            const found: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
            if (found?.querySelector('input[name="name"]') == undefined) {
                throw new Error('The form did not open.');
            }
            return found;
        });
        await ProjectsTestingUtilities.type(harness.fixture, dialog.querySelector('input[name="name"]'), 'Review');
        DomTestingUtilities.findButton(dialog, 'Add a column').click();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        await vi.waitFor(() => controller.expectOne({ method: 'POST', url: `${sectionUrl}/${IDS.website}/columns` }));
    });

    test('adds a task at the end of a column and a column at the end of the board', async () => {
        const [fixture, root] = await render();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);

        const footer: Element | null | undefined = root.querySelectorAll('ui-board section')[2]?.querySelector('[data-board-focus^="footer"]');
        await ProjectsTestingUtilities.type(fixture, footer?.querySelector('input'), ' Go live ');
        footer?.querySelector('form')?.requestSubmit();
        await ProjectsTestingUtilities.render(fixture);
        const create: TestRequest = controller.expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/${IDS.website}/tasks` });
        expect(create.request.body).toEqual({ columnId: IDS.done, title: 'Go live' });
        create.flush({ ...PHOTOS, id: 'e5000000-0000-4000-8000-000000000009', title: 'Go live', columnId: IDS.done, position: 2, assigneeIds: [], labelIds: [] });
        await ProjectsTestingUtilities.settle(fixture, {});
        expect(findCards(root)[2]).toEqual(['Set up the hosting', 'Go live']);
        expect(root.querySelector('ngx-project-board > div > p[role="status"]')?.textContent.trim()).toBe('Go live was added.');

        DomTestingUtilities.findButton(root, 'Add a column').click();
        const dialog: HTMLDialogElement = await openForm(fixture);
        expect(ProjectsTestingUtilities.getText(dialog.querySelector('h2'))).toBe('Add a column');
        expect(dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(false);
        await ProjectsTestingUtilities.type(fixture, dialog.querySelector('input[name="name"]'), 'Review');
        DomTestingUtilities.findButton(dialog, 'Add a column').click();
        const column: TestRequest = await vi.waitFor(() => controller.expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/${IDS.website}/columns` }));
        expect(column.request.body).toEqual({ name: 'Review', isDone: false });
        column.flush({ id: 'c3000000-0000-4000-8000-000000000004', tenantId: WEBSITE.tenantId, projectId: IDS.website, name: 'Review', position: 4, isDone: false });
        await vi.waitFor(async () => {
            await ProjectsTestingUtilities.settle(fixture, {});
            expect(dialog.open).toBe(false);
        });
        expect(findColumns(root)).toEqual(['To do', 'Doing', 'Done', 'Review']);
        expect(root.querySelector('ngx-project-board > div > p[role="status"]')?.textContent.trim()).toBe('The column Review was added.');
    });

    test('renames a column in a dialog its menu opens, which only asks for the name', async () => {
        const [fixture, root] = await render();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);

        DomTestingUtilities.findButton(root, 'Rename the column').click();
        const dialog: HTMLDialogElement = await openForm(fixture);
        expect(ProjectsTestingUtilities.getText(dialog.querySelector('h2'))).toBe('Rename the column');
        expect(dialog.querySelector<HTMLInputElement>('input[name="name"]')?.value).toBe('To do');
        expect(dialog.querySelector('input[type="checkbox"]')).toBeNull();
        await ProjectsTestingUtilities.type(fixture, dialog.querySelector('input[name="name"]'), 'Backlog');
        DomTestingUtilities.findButton(dialog, 'Save').click();

        const request: TestRequest = await vi.waitFor(() => controller.expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/columns/${IDS.todo}` }));
        expect(request.request.body).toEqual({ name: 'Backlog' });
        request.flush({ ...BOARD.columns[0], name: 'Backlog' });
        await vi.waitFor(async () => {
            await ProjectsTestingUtilities.settle(fixture, {});
            expect(findColumns(root)).toEqual(['Backlog', 'Doing', 'Done']);
        });
    });

    test('moves a column forward with its menu, after the column after it', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'Move forward').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/columns/${IDS.todo}/move` });
        expect(request.request.body).toEqual({ afterColumnId: IDS.doing });
    });

    test.for<ProjectRole>(['viewer', 'commenter'])('shows a guest the api answers as a %s no control that changes the board', async role => {
        const [, root] = await render(ProjectsBackendUtilities.getAnswers({ role, fullAccess: false }));

        expect(findCards(root)[0]).toHaveLength(3);
        expect(root.querySelectorAll('button[aria-label^="Move"]')).toHaveLength(0);
        expect(root.querySelectorAll('button[aria-label^="Actions of"]')).toHaveLength(0);
        expect(findForms(root)).toHaveLength(0);
        // the names of the assignees still show, which a guest gets without their emails
        expect(ProjectsTestingUtilities.getText(root.querySelectorAll('ui-board li[data-board-focus] > div')[1])).toContain('John Smith and Grace Miller');
    });

    test('shows a member who reads every project no control that changes the board', async () => {
        const [, root] = await render(ProjectsBackendUtilities.getAnswers({ role: 'viewer', fullAccess: true }));

        expect(findCards(root)[0]).toHaveLength(3);
        expect(root.querySelectorAll('button[aria-label^="Move"]')).toHaveLength(0);
        expect(findForms(root)).toHaveLength(0);
    });

    test('shows an editor no control that changes an archived project', async () => {
        const answers: Record<string, FakeAnswer> = {
            ...ProjectsBackendUtilities.getAnswers(),
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/board`]: { status: 200, body: { ...BOARD, project: { ...WEBSITE, archivedAt: '2026-11-25T10:00:00.000Z' } } }
        };
        const [, root] = await render(answers);

        expect(ProjectsTestingUtilities.getText(root)).toContain('The project is archived, so nothing of it can be changed.');
        expect(root.querySelectorAll('button[aria-label^="Move"]')).toHaveLength(0);
        expect(findForms(root)).toHaveLength(0);
        expect(DomTestingUtilities.findButtons(root, 'Add a column')).toHaveLength(0);
    });

    test('says when the project was deleted while its board was open', async () => {
        const [fixture, root] = await render();

        pushChange({ type: 'project-deleted', projectId: IDS.website });
        await ProjectsTestingUtilities.settle(fixture, {});

        expect(ProjectsTestingUtilities.getText(root)).toContain('The project was deleted.');
        expect(root.querySelector('ui-board')).toBeNull();
    });

    describe('with a task open over it', () => {
        const boardUrl: string = `/projects/${IDS.website}`;
        const taskUrl: string = `${boardUrl}/tasks/${IDS.texts}`;

        beforeEach(() => {
            TestBed.resetTestingModule();
            TestBed.configureTestingModule({
                providers: [
                    ...ProjectsTestingUtilities.getProviders(websocket),
                    provideRouter(
                        [{ path: 'projects/:projectId', children: [{ ...PROJECT_BOARD_ROUTE, component: ProjectBoardComponent }] }],
                        withComponentInputBinding()
                    )
                ]
            });
        });

        async function open(url: string): Promise<RouterTestingHarness> {
            const harness: RouterTestingHarness = await RouterTestingHarness.create();
            document.body.append(harness.fixture.nativeElement as HTMLElement);
            await harness.navigateByUrl(url);
            await ProjectsTestingUtilities.settle(harness.fixture, ProjectsBackendUtilities.getAnswers());
            return harness;
        }

        function findOpenDialog(text: string): HTMLDialogElement | undefined {
            return [...document.querySelectorAll('dialog[open]')]
                .find((dialog): dialog is HTMLDialogElement => dialog instanceof HTMLDialogElement && ProjectsTestingUtilities.getText(dialog).includes(text));
        }

        test('opens the task of tasks/:taskId in a dialog over the board, and goes to the board, which stays, once it closes', async () => {
            const harness: RouterTestingHarness = await open(taskUrl);
            const board: unknown = harness.routeDebugElement?.componentInstance;

            const dialog: HTMLDialogElement | undefined = findOpenDialog('Write the texts of the services pages');
            expect(dialog?.querySelectorAll('[role="tab"]')).toHaveLength(3);
            // the board and the task share the subscription to the board
            expect(websocket.sent.map(sent => sent.event)).toEqual(['projects:subscribe']);

            DomTestingUtilities.findButton(dialog ?? document, 'Close').click();
            await ProjectsTestingUtilities.settle(harness.fixture, ProjectsBackendUtilities.getAnswers());

            expect(TestBed.inject(Router).url).toBe(boardUrl);
            expect(document.querySelector('dialog[open]')).toBeNull();
            expect(harness.routeDebugElement?.componentInstance).toBe(board);
            expect(websocket.sent.map(sent => sent.event)).toEqual(['projects:subscribe']);
        });

        test('asks before closing a task with changes that weren\'t saved', async () => {
            const harness: RouterTestingHarness = await open(taskUrl);
            const dialog: HTMLDialogElement | undefined = findOpenDialog('Write the texts of the services pages');
            await ProjectsTestingUtilities.type(harness.fixture, dialog?.querySelector('input[name="title"]'), 'My title');

            DomTestingUtilities.findButton(dialog ?? document, 'Close').click();
            await ProjectsTestingUtilities.render(harness.fixture);
            DomTestingUtilities.findButton(findOpenDialog('Discard your changes?') ?? document, 'Cancel').click();
            await ProjectsTestingUtilities.settle(harness.fixture, {});
            expect(TestBed.inject(Router).url).toBe(taskUrl);

            DomTestingUtilities.findButton(dialog ?? document, 'Close').click();
            await ProjectsTestingUtilities.render(harness.fixture);
            DomTestingUtilities.findButton(findOpenDialog('Discard your changes?') ?? document, 'Discard').click();
            await ProjectsTestingUtilities.settle(harness.fixture, ProjectsBackendUtilities.getAnswers());
            expect(TestBed.inject(Router).url).toBe(boardUrl);
            // the button asked already, the route doesn't ask again
            expect(findOpenDialog('Discard your changes?')).toBeUndefined();
        });

        test('asks on escape for a task with changes that weren\'t saved, but not when escape closes a popover inside it', async () => {
            const harness: RouterTestingHarness = await open(taskUrl);
            const dialog: HTMLDialogElement | undefined = findOpenDialog('Write the texts of the services pages');
            await ProjectsTestingUtilities.type(harness.fixture, dialog?.querySelector('input[name="title"]'), 'My title');

            // the calendar of the due date, which the browser closes on escape
            dialog?.querySelector('ui-input-date [popover]')
                ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
            await ProjectsTestingUtilities.render(harness.fixture);
            expect(findOpenDialog('Discard your changes?')).toBeUndefined();

            dialog?.querySelector('input[name="title"]')
                ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
            await ProjectsTestingUtilities.render(harness.fixture);
            expect(findOpenDialog('Discard your changes?')).toBeDefined();
        });

        test('asks before going to another task while the open one has changes that weren\'t saved', async () => {
            const imprintUrl: string = `${boardUrl}/tasks/${IDS.imprint}`;
            const harness: RouterTestingHarness = await open(taskUrl);
            const dialog: HTMLDialogElement | undefined = findOpenDialog('Write the texts of the services pages');
            const title: () => string | undefined = () => dialog?.querySelector<HTMLInputElement>('input[name="title"]')?.value;
            await ProjectsTestingUtilities.type(harness.fixture, dialog?.querySelector('input[name="title"]'), 'My title');

            dialog?.querySelector<HTMLAnchorElement>(`a[href="${imprintUrl}"]`)?.click();
            await ProjectsTestingUtilities.render(harness.fixture);
            DomTestingUtilities.findButton(findOpenDialog('Discard your changes?') ?? document, 'Cancel').click();
            await ProjectsTestingUtilities.settle(harness.fixture, ProjectsBackendUtilities.getAnswers());
            expect(TestBed.inject(Router).url).toBe(taskUrl);
            expect(title()).toBe('My title');

            dialog?.querySelector<HTMLAnchorElement>(`a[href="${imprintUrl}"]`)?.click();
            await ProjectsTestingUtilities.render(harness.fixture);
            DomTestingUtilities.findButton(findOpenDialog('Discard your changes?') ?? document, 'Discard').click();
            await ProjectsTestingUtilities.settle(harness.fixture, ProjectsBackendUtilities.getAnswers());
            expect(TestBed.inject(Router).url).toBe(imprintUrl);
            expect(title()).toBe('Update the imprint');
        });

        test('names the dialog of a task before the board loaded', async () => {
            const harness: RouterTestingHarness = await RouterTestingHarness.create();
            document.body.append(harness.fixture.nativeElement as HTMLElement);
            await harness.navigateByUrl(taskUrl);
            await ProjectsTestingUtilities.render(harness.fixture);

            expect(document.querySelector('dialog[open]')?.getAttribute('aria-label')).toBe('Task');
            await ProjectsTestingUtilities.settle(harness.fixture, ProjectsBackendUtilities.getAnswers());
            expect(document.querySelector('dialog[open]')?.getAttribute('aria-label')).toBe('Write the texts of the services pages');
        });
    });
});