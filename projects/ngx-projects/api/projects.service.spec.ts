import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideWebsocketConfig, WebsocketAnswerError } from '@service-soft/ngx-websocket/websocket';
import { HttpTestingUtilities } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { describe, expect, test } from 'vitest';
import { PaginationResult, PROJECT_BOARD_WEBSOCKET_EVENT, ProjectBoardMessageModel, ProjectModel, TaskModel } from 'zibri-contract';

import { BOARD, COLUMNS, COMMENTS, GRACE_SHARE, IDS, LABELS, PROJECTS, PROJECTS_BASE_URL, QUESTION, RECURRING_TASKS, TENANT_CALENDAR, TEXTS, TEXTS_DETAILS, USERS, WEBSITE, WEBSITE_CALENDAR } from '../fixtures/projects.fixtures';
import { ProjectsConfigChanges } from './projects-config-changes.model';
import { provideProjectsConfig } from './projects-config.provider';
import { ProjectsService } from './projects.service';

/**
 * A request of the service, what it sends and what the api answers it with.
 */
type ProjectsRoute = {
    /**
     * Sends the request.
     */
    send: (service: ProjectsService) => Promise<unknown>,
    /**
     * Its method.
     */
    method: string,
    /**
     * Its url, with the query.
     */
    url: string,
    /**
     * Its body, null for none.
     */
    body: unknown,
    /**
     * What the api answers, null for no content.
     */
    answer: object | null
};

const WEBSITE_URL: string = `${PROJECTS_BASE_URL}/${IDS.website}`;

/* eslint-disable unicorn/no-null -- a request without a body and an answer without content are null, as HttpClient has them */
const ROUTES: ProjectsRoute[] = [
    { send: service => service.resolveProject(IDS.website), method: 'GET', url: WEBSITE_URL, body: null, answer: { ...WEBSITE, access: BOARD.access } },
    { send: service => service.resolveBoard(IDS.website), method: 'GET', url: `${WEBSITE_URL}/board`, body: null, answer: BOARD },
    { send: service => service.resolveProjectUsers(IDS.website), method: 'GET', url: `${WEBSITE_URL}/users`, body: null, answer: USERS },
    {
        send: service => service.createColumn(IDS.website, { name: 'Review', isDone: false, afterColumnId: IDS.doing }),
        method: 'POST',
        url: `${WEBSITE_URL}/columns`,
        body: { name: 'Review', isDone: false, afterColumnId: IDS.doing },
        answer: COLUMNS[1] ?? {}
    },
    { send: service => service.updateColumn(IDS.done, { isDone: false }), method: 'PATCH', url: `${PROJECTS_BASE_URL}/columns/${IDS.done}`, body: { isDone: false }, answer: COLUMNS[2] ?? {} },
    {
        send: service => service.moveColumn(IDS.done, { afterColumnId: null }),
        method: 'POST',
        url: `${PROJECTS_BASE_URL}/columns/${IDS.done}/move`,
        body: { afterColumnId: null },
        answer: COLUMNS[2] ?? {}
    },
    { send: service => service.deleteColumn(IDS.doing), method: 'DELETE', url: `${PROJECTS_BASE_URL}/columns/${IDS.doing}`, body: null, answer: null },
    {
        send: service => service.createTask(IDS.website, { title: 'Go live', columnId: IDS.todo }),
        method: 'POST',
        url: `${WEBSITE_URL}/tasks`,
        body: { title: 'Go live', columnId: IDS.todo },
        answer: TEXTS
    },
    { send: service => service.resolveTask(IDS.texts), method: 'GET', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}`, body: null, answer: TEXTS_DETAILS },
    { send: service => service.updateTask(IDS.texts, { title: 'Texts' }), method: 'PATCH', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}`, body: { title: 'Texts' }, answer: TEXTS },
    {
        send: service => service.moveTask(IDS.texts, { columnId: IDS.done, afterTaskId: IDS.hosting }),
        method: 'POST',
        url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}/move`,
        body: { columnId: IDS.done, afterTaskId: IDS.hosting },
        answer: TEXTS
    },
    { send: service => service.deleteTask(IDS.texts), method: 'DELETE', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}`, body: null, answer: null },
    {
        send: service => service.createLabel(IDS.website, { name: 'Legal', color: 'error' }),
        method: 'POST',
        url: `${WEBSITE_URL}/labels`,
        body: { name: 'Legal', color: 'error' },
        answer: LABELS[0] ?? {}
    },
    { send: service => service.updateLabel(IDS.bug, { color: 'secondary' }), method: 'PATCH', url: `${PROJECTS_BASE_URL}/labels/${IDS.bug}`, body: { color: 'secondary' }, answer: LABELS[0] ?? {} },
    { send: service => service.deleteLabel(IDS.bug), method: 'DELETE', url: `${PROJECTS_BASE_URL}/labels/${IDS.bug}`, body: null, answer: null },
    { send: service => service.resolveComments(IDS.texts, 2, 20), method: 'GET', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}/comments?page=2&limit=20`, body: null, answer: COMMENTS },
    { send: service => service.createComment(IDS.texts, 'Done?'), method: 'POST', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}/comments`, body: { text: 'Done?' }, answer: QUESTION },
    { send: service => service.updateComment(IDS.question, 'Done!'), method: 'PATCH', url: `${PROJECTS_BASE_URL}/comments/${IDS.question}`, body: { text: 'Done!' }, answer: QUESTION },
    { send: service => service.deleteComment(IDS.question), method: 'DELETE', url: `${PROJECTS_BASE_URL}/comments/${IDS.question}`, body: null, answer: null },
    { send: service => service.resolveShares(IDS.website), method: 'GET', url: `${WEBSITE_URL}/shares`, body: null, answer: [GRACE_SHARE] },
    { send: service => service.shareWithMember(IDS.website, IDS.grace, 'editor'), method: 'PUT', url: `${WEBSITE_URL}/shares/${IDS.grace}`, body: { role: 'editor' }, answer: GRACE_SHARE },
    {
        send: service => service.shareByEmail(IDS.website, { email: 'grace@customer.example', name: 'Grace Miller', role: 'commenter', withoutPassword: true }),
        method: 'POST',
        url: `${WEBSITE_URL}/shares`,
        body: { email: 'grace@customer.example', name: 'Grace Miller', role: 'commenter', withoutPassword: true },
        answer: { share: GRACE_SHARE, invitationId: null }
    },
    { send: service => service.unshare(IDS.website, IDS.grace), method: 'DELETE', url: `${WEBSITE_URL}/shares/${IDS.grace}`, body: null, answer: null },
    { send: service => service.resolveRecurringTasks(IDS.website), method: 'GET', url: `${WEBSITE_URL}/recurring-tasks`, body: null, answer: RECURRING_TASKS },
    {
        send: service => service.createRecurringTask(IDS.website, { title: 'Renew the certificate', recurrence: { every: 1, unit: 'year' }, startsOn: '2027-01-01', timezone: 'Europe/Berlin' }),
        method: 'POST',
        url: `${WEBSITE_URL}/recurring-tasks`,
        body: { title: 'Renew the certificate', recurrence: { every: 1, unit: 'year' }, startsOn: '2027-01-01', timezone: 'Europe/Berlin' },
        answer: RECURRING_TASKS[1] ?? {}
    },
    {
        send: service => service.updateRecurringTask(IDS.backup, { paused: false }),
        method: 'PATCH',
        url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.backup}`,
        body: { paused: false },
        answer: RECURRING_TASKS[0] ?? {}
    },
    { send: service => service.deleteRecurringTask(IDS.backup), method: 'DELETE', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.backup}`, body: null, answer: null },
    { send: service => service.resolveCalendar(IDS.website), method: 'GET', url: `${WEBSITE_URL}/calendar`, body: null, answer: WEBSITE_CALENDAR },
    { send: service => service.resolveCalendar(undefined), method: 'GET', url: `${PROJECTS_BASE_URL}/calendar`, body: null, answer: TENANT_CALENDAR },
    {
        send: service => service.updateCalendar(undefined, { nonWorkingDay: 'next' }),
        method: 'PATCH',
        url: `${PROJECTS_BASE_URL}/calendar`,
        body: { nonWorkingDay: 'next' },
        answer: TENANT_CALENDAR
    }
];
/* eslint-enable unicorn/no-null */

function setup(config: ProjectsConfigChanges = {}, ...providers: Provider[]): [ProjectsService, HttpTestingController] {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideProjectsConfig({ baseUrl: PROJECTS_BASE_URL, ...config }), ...providers]
    });
    return [TestBed.inject(ProjectsService), TestBed.inject(HttpTestingController)];
}

function createProjects(amount: number): ProjectModel[] {
    return Array.from({ length: amount }, (_, index) => ({ ...WEBSITE, id: `project-${index}`, name: `Project ${index}` }));
}

describe('ProjectsService', () => {
    test('sends every route to its method and url, with its body, and answers what the api answered', async () => {
        const [service, http] = setup();

        for (const route of ROUTES) {
            const answer: Promise<unknown> = route.send(service);
            const request: TestRequest = http.expectOne(candidate => candidate.urlWithParams === route.url, `${route.method} ${route.url}`);
            expect(request.request.method).toBe(route.method);
            expect(request.request.body).toEqual(route.body);
            if (route.answer == undefined) {
                HttpTestingUtilities.flushNoContent(request);
                await expect(answer).resolves.toBeUndefined();
            }
            else {
                request.flush(route.answer);
                await expect(answer).resolves.toEqual(route.answer);
            }
        }
        http.verify();
    });

    test('loads a page of the projects, and sends the filters only when they filter', async () => {
        const [service, http] = setup();

        const page: Promise<PaginationResult<ProjectModel>> = service.resolveProjects({ page: 2, limit: 10, parentId: IDS.internal, search: 'blog', includeArchived: true });
        const request: TestRequest = http.expectOne(({ url }) => url === PROJECTS_BASE_URL);
        expect(request.request.params.toString()).toBe(`page=2&limit=10&parentId=${IDS.internal}&search=blog&includeArchived=true`);
        request.flush({ items: PROJECTS, totalAmount: 6 });
        await expect(page).resolves.toEqual({ items: PROJECTS, totalAmount: 6 });

        void service.resolveProjects({ page: 1, limit: 10, search: '', includeArchived: false });
        expect(http.expectOne(({ url }) => url === PROJECTS_BASE_URL).request.params.toString()).toBe('page=1&limit=10');
    });

    test('loads a page of the tasks, such as the open ones, and sends the filters only when they filter', async () => {
        const [service, http] = setup();

        const page: Promise<PaginationResult<TaskModel>> = service.resolveTasks({ page: 1, limit: 5, projectId: IDS.website, assigneeId: IDS.grace, done: false });
        const request: TestRequest = http.expectOne(({ url }) => url === `${PROJECTS_BASE_URL}/tasks`);
        expect(request.request.params.toString()).toBe(`page=1&limit=5&projectId=${IDS.website}&assigneeId=${IDS.grace}&done=false`);
        request.flush({ items: [TEXTS], totalAmount: 7 });
        await expect(page).resolves.toEqual({ items: [TEXTS], totalAmount: 7 });

        void service.resolveTasks({ page: 1, limit: 5, search: '', includeArchived: false });
        expect(http.expectOne(({ url }) => url === `${PROJECTS_BASE_URL}/tasks`).request.params.toString()).toBe('page=1&limit=5');
    });

    test('loads every project page by page, until it has as many as there are', async () => {
        const [service, http] = setup();
        const projects: ProjectModel[] = createProjects(150);

        const all: Promise<ProjectModel[]> = service.resolveAllProjects(true);
        const first: TestRequest = http.expectOne(({ url }) => url === PROJECTS_BASE_URL);
        expect(first.request.params.toString()).toBe('page=1&limit=100&includeArchived=true');
        first.flush({ items: projects.slice(0, 100), totalAmount: 150 });
        await new Promise(resolve => setTimeout(resolve));
        const second: TestRequest = http.expectOne(({ url }) => url === PROJECTS_BASE_URL);
        expect(second.request.params.toString()).toBe('page=2&limit=100&includeArchived=true');
        second.flush({ items: projects.slice(100), totalAmount: 150 });

        await expect(all).resolves.toEqual(projects);
        http.verify();
    });

    test('stops at an empty page, like when projects were deleted while it loaded', async () => {
        const [service, http] = setup();

        const all: Promise<ProjectModel[]> = service.resolveAllProjects(false);
        const first: TestRequest = http.expectOne(({ url }) => url === PROJECTS_BASE_URL);
        expect(first.request.params.toString()).toBe('page=1&limit=100');
        first.flush({ items: PROJECTS, totalAmount: 200 });
        await new Promise(resolve => setTimeout(resolve));
        http.expectOne(({ url }) => url === PROJECTS_BASE_URL).flush({ items: [], totalAmount: 6 });

        await expect(all).resolves.toEqual(PROJECTS);
        http.verify();
    });

    test('counts the projects it writes, but not a change the api refused', async () => {
        const [service, http] = setup();
        expect(service.revision()).toBe(0);

        const created: Promise<ProjectModel> = service.createProject({ name: 'Website', parentId: IDS.customer });
        const create: TestRequest = http.expectOne({ method: 'POST', url: PROJECTS_BASE_URL });
        expect(create.request.body).toEqual({ name: 'Website', parentId: IDS.customer });
        create.flush(WEBSITE);
        await expect(created).resolves.toEqual(WEBSITE);
        expect(service.revision()).toBe(1);

        void service.updateProject(IDS.website, { name: 'Website relaunch' });
        const update: TestRequest = http.expectOne({ method: 'PATCH', url: WEBSITE_URL });
        expect(update.request.body).toEqual({ name: 'Website relaunch' });
        update.flush(WEBSITE);

        const archived: Promise<ProjectModel> = service.archiveProject(IDS.website);
        const archive: TestRequest = http.expectOne({ method: 'POST', url: `${WEBSITE_URL}/archive` });
        expect(archive.request.body).toEqual({});
        archive.flush({ ...WEBSITE, archivedAt: '2026-11-29T10:00:00.000Z' });
        await archived;

        const unarchived: Promise<ProjectModel> = service.unarchiveProject(IDS.website);
        http.expectOne({ method: 'DELETE', url: `${WEBSITE_URL}/archive` }).flush(WEBSITE);
        await unarchived;

        const deleted: Promise<void> = service.deleteProject(IDS.website);
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: WEBSITE_URL }));
        await deleted;
        expect(service.revision()).toBe(5);

        const refused: Promise<ProjectModel> = service.unarchiveProject(IDS.seoBlog);
        http.expectOne({ method: 'DELETE', url: `${PROJECTS_BASE_URL}/${IDS.seoBlog}/archive` })
            .flush({ status: 409, message: 'The project above it is archived.' }, { status: 409, statusText: 'Conflict' });
        await expect(refused).rejects.toBeInstanceOf(HttpErrorResponse);
        expect(service.revision()).toBe(5);
    });

    test('encodes the ids in the url, and takes the paths of the config', () => {
        const [service, http] = setup({ paths: { tasks: 'todos', move: 'reorder' } });

        void service.moveTask('a/b?c', { columnId: IDS.done });
        http.expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/todos/a%2Fb%3Fc/reorder` });
        void service.createTask(IDS.website, { title: 'Go live', columnId: IDS.todo });
        http.expectOne({ method: 'POST', url: `${WEBSITE_URL}/todos` });
        http.verify();
    });

    test('says what is missing without the baseUrl', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });

        await expect(TestBed.inject(ProjectsService).resolveBoard(IDS.website)).rejects.toThrow('provideProjectsConfig({ baseUrl })');
    });

    test('subscribes to a board and hears its changes through the websocket, with the prefix of the config', async () => {
        const websocket: FakeWebsocket = new FakeWebsocket();
        websocket.answer('board:subscribe', body => ({ data: body }));
        websocket.answer('board:unsubscribe', body => ({ data: body }));
        const [service] = setup({ websocketEventPrefix: 'board:' }, provideWebsocketConfig({ url: '/', createClient: websocket.createClient }));
        const messages: ProjectBoardMessageModel[] = [];
        service.listenToBoards().subscribe(message => messages.push(message));

        await service.subscribeToBoard(IDS.website);
        const deleted: ProjectBoardMessageModel = { type: 'task-deleted', projectId: IDS.website, taskId: IDS.texts };
        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, deleted);
        await service.unsubscribeFromBoard(IDS.website);

        expect(websocket.sent).toEqual([
            { event: 'board:subscribe', message: { headers: {}, body: { projectId: IDS.website } } },
            { event: 'board:unsubscribe', message: { headers: {}, body: { projectId: IDS.website } } }
        ]);
        expect(messages).toEqual([deleted]);
    });

    test('subscribes to a board once for the views that show it, and ends the subscription with the last of them', async () => {
        const websocket: FakeWebsocket = new FakeWebsocket();
        websocket.answer('projects:subscribe', body => ({ data: body }));
        websocket.answer('projects:unsubscribe', body => ({ data: body }));
        const [service] = setup({}, provideWebsocketConfig({ url: '/', createClient: websocket.createClient }));

        // like the board and a task opened over it
        await Promise.all([service.subscribeToBoard(IDS.website), service.subscribeToBoard(IDS.website)]);
        await service.unsubscribeFromBoard(IDS.website);
        expect(websocket.sent.map(sent => sent.event)).toEqual(['projects:subscribe']);

        await service.unsubscribeFromBoard(IDS.website);
        expect(websocket.sent.map(sent => sent.event)).toEqual(['projects:subscribe', 'projects:unsubscribe']);
    });

    test('rejects the subscription to a board the api refuses', async () => {
        const websocket: FakeWebsocket = new FakeWebsocket();
        websocket.answer('projects:subscribe', () => ({ status: 404, error: { status: 404, message: 'There is no such project.' } }));
        const [service] = setup({}, provideWebsocketConfig({ url: '/', createClient: websocket.createClient }));

        const subscribed: Promise<void> = service.subscribeToBoard(IDS.website);

        await expect(subscribed).rejects.toBeInstanceOf(WebsocketAnswerError);
        await expect(subscribed).rejects.toMatchObject({ status: 404 });
    });

    test('hears when the websocket couldn\'t send every change it missed', async () => {
        const websocket: FakeWebsocket = new FakeWebsocket();
        websocket.answer('projects:subscribe', body => ({ data: body }));
        const [service] = setup({}, provideWebsocketConfig({ url: '/', createClient: websocket.createClient }));
        let lost: number = 0;
        service.listenToLostChanges().subscribe(() => lost++);
        service.listenToBoards().subscribe();
        await service.subscribeToBoard(IDS.website);
        // a stored message the board heard, whose seq the websocket connects again with
        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, { type: 'task-deleted', projectId: IDS.website, taskId: IDS.texts });

        websocket.drop();
        websocket.replaysIncompletely = true;
        websocket.restore();
        await new Promise(resolve => setTimeout(resolve));

        expect(lost).toBe(1);
    });
});