import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FakeWebsocket } from 'testing/websocket';
import { beforeEach, describe, expect, test } from 'vitest';
import { PROJECT_BOARD_WEBSOCKET_EVENT, ProjectBoardMessageModel, ProjectBoardModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { BOARD, IDS, PROJECTS, PROJECTS_BASE_URL, TEXTS, USERS } from '../fixtures/projects.fixtures';
import { ProjectBoardService } from './project-board.service';
import { ProjectsConfigChanges } from './projects-config-changes.model';

const BOARD_URL: string = `${PROJECTS_BASE_URL}/${IDS.website}/board`;

const INTERNAL_URL: string = `${PROJECTS_BASE_URL}/${IDS.internal}/board`;

let websocket: FakeWebsocket;

function setup(config: ProjectsConfigChanges = {}): [ProjectBoardService, HttpTestingController] {
    TestBed.configureTestingModule({ providers: [...ProjectsTestingUtilities.getProviders(websocket, config), ProjectBoardService] });
    return [TestBed.inject(ProjectBoardService), TestBed.inject(HttpTestingController)];
}

// lets the websocket answer and the service send what follows
async function tick(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve));
}

function pushChange(change: ProjectBoardMessageModel): void {
    websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, change);
}

function getInternalBoard(): ProjectBoardModel {
    const internal: ProjectBoardModel['project'] | undefined = PROJECTS.find(project => project.id === IDS.internal);
    if (internal == undefined) {
        throw new Error('The fixtures have no internal project.');
    }
    return { ...BOARD, project: internal, tasks: BOARD.tasks.map(task => ({ ...task, projectId: IDS.internal })) };
}

describe('ProjectBoardService', () => {
    beforeEach(() => {
        websocket = ProjectsBackendUtilities.createWebsocket();
    });

    test('subscribes to the board, loads it, and shows that it loads meanwhile', async () => {
        const [service, http] = setup();
        expect(service.board()).toBeUndefined();

        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        expect(websocket.sent).toEqual([{ event: 'projects:subscribe', message: { headers: {}, body: { projectId: IDS.website } } }]);
        expect(service.loading()).toBe(true);
        http.expectOne({ method: 'GET', url: BOARD_URL }).flush(BOARD);
        await opened;

        expect(service.board()).toEqual(BOARD);
        expect(service.loading()).toBe(false);
        expect(service.failed()).toBe(false);
        http.verify();
    });

    test('applies the changes that arrive while the board loads to the board once it is there', async () => {
        const [service, http] = setup();
        const messages: ProjectBoardMessageModel[] = [];
        service.messages.subscribe(message => messages.push(message));

        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        const request: TestRequest = http.expectOne({ method: 'GET', url: BOARD_URL });
        const deleted: ProjectBoardMessageModel = { type: 'task-deleted', projectId: IDS.website, taskId: IDS.privacy };
        pushChange(deleted);
        // a change of another board changes nothing
        pushChange({ type: 'task-deleted', projectId: IDS.internal, taskId: IDS.texts });
        request.flush(BOARD);
        await opened;

        expect(service.board()?.tasks.map(task => task.id)).toEqual([IDS.texts, IDS.photos, IDS.imprint, IDS.hosting]);
        expect(messages).toEqual([deleted]);
    });

    test('follows the changes of the board once it loaded, and says when its project was deleted', async () => {
        const [service, http] = setup();
        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush(BOARD);
        await opened;

        pushChange({ type: 'task-moved', projectId: IDS.website, task: { ...TEXTS, columnId: IDS.done, position: 0 } });
        expect(service.board()?.tasks.find(task => task.id === IDS.texts)?.columnId).toBe(IDS.done);
        expect(service.deleted()).toBe(false);

        pushChange({ type: 'project-deleted', projectId: IDS.website });
        expect(service.deleted()).toBe(true);
    });

    test('loads the users of the project for a task assigned to someone the board doesn\'t know yet', async () => {
        const [service, http] = setup();
        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush({ ...BOARD, users: USERS.slice(0, 2) });
        await opened;

        // a task of someone the board knows needs no users
        pushChange({ type: 'task-updated', projectId: IDS.website, task: { ...TEXTS, assigneeIds: [IDS.jane] } });
        http.expectNone(`${PROJECTS_BASE_URL}/${IDS.website}/users`);

        pushChange({ type: 'task-created', projectId: IDS.website, task: { ...TEXTS, id: 'e5000000-0000-4000-8000-000000000009', assigneeIds: [IDS.grace] } });
        http.expectOne({ method: 'GET', url: `${PROJECTS_BASE_URL}/${IDS.website}/users` }).flush(USERS);
        await tick();

        expect(service.board()?.users).toEqual(USERS);
        expect(service.board()?.tasks).toHaveLength(BOARD.tasks.length + 1);
    });

    test('says when the board couldn\'t be loaded, and shows it once it loads again', async () => {
        const [service, http] = setup();
        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush({ status: 500 }, { status: 500, statusText: 'Error' });
        await opened;
        expect(service.failed()).toBe(true);
        expect(service.board()).toBeUndefined();

        const reloaded: Promise<void> = service.reload();
        expect(service.failed()).toBe(false);
        http.expectOne(BOARD_URL).flush(BOARD);
        await reloaded;

        expect(service.board()).toEqual(BOARD);
    });

    test('loads the board again when the websocket couldn\'t send what it missed', async () => {
        const [service, http] = setup();
        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush(BOARD);
        await opened;
        // a message the websocket received, whose seq it connects again with
        pushChange({ type: 'task-deleted', projectId: IDS.internal, taskId: IDS.texts });

        websocket.drop();
        websocket.replaysIncompletely = true;
        websocket.restore();
        await tick();
        http.expectOne(BOARD_URL).flush({ ...BOARD, tasks: [TEXTS] });
        await tick();

        expect(service.board()?.tasks).toEqual([TEXTS]);
    });

    test('changes the board right away, and nothing before it loaded', async () => {
        const [service, http] = setup();
        service.update(board => ({ ...board, tasks: [] }));
        expect(service.board()).toBeUndefined();

        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush(BOARD);
        await opened;
        service.update(board => ({ ...board, tasks: [] }));

        expect(service.board()?.tasks).toEqual([]);
    });

    test('loads the board without the websocket without live updates, and with it when it refuses the subscription', async () => {
        const [service, http] = setup({ liveUpdates: false });
        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush(BOARD);
        await opened;
        service.close();
        expect(service.board()).toEqual(BOARD);
        expect(websocket.sent).toEqual([]);

        TestBed.resetTestingModule();
        websocket = ProjectsBackendUtilities.createWebsocket();
        websocket.answer('projects:subscribe', () => ({ status: 404, error: { status: 404, message: 'There is no such project.' } }));
        const [refused, refusedHttp] = setup();
        const refusedOpened: Promise<void> = refused.open(IDS.website);
        await tick();
        refusedHttp.expectOne(BOARD_URL).flush(BOARD);
        await refusedOpened;
        expect(refused.board()).toEqual(BOARD);
    });

    test('ends the subscription to a board once it opens another one, and once the view that provides it is destroyed', async () => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(websocket) });
        const injector: EnvironmentInjector = createEnvironmentInjector([ProjectBoardService], TestBed.inject(EnvironmentInjector));
        const service: ProjectBoardService = injector.get(ProjectBoardService);
        const http: HttpTestingController = TestBed.inject(HttpTestingController);

        const opened: Promise<void> = service.open(IDS.website);
        await tick();
        http.expectOne(BOARD_URL).flush(BOARD);
        await opened;
        const internal: Promise<void> = service.open(IDS.internal);
        await tick();
        http.expectOne(INTERNAL_URL).flush(getInternalBoard());
        await internal;
        injector.destroy();
        await tick();

        expect(websocket.sent.map(sent => [sent.event, sent.message])).toEqual([
            ['projects:subscribe', { headers: {}, body: { projectId: IDS.website } }],
            ['projects:unsubscribe', { headers: {}, body: { projectId: IDS.website } }],
            ['projects:subscribe', { headers: {}, body: { projectId: IDS.internal } }],
            ['projects:unsubscribe', { headers: {}, body: { projectId: IDS.internal } }]
        ]);
        expect(service.board()?.project.id).toBe(IDS.internal);
    });

    test('keeps loading a board opened in place of one still loading, with the changes that arrive meanwhile', async () => {
        const [service, http] = setup();
        const website: Promise<void> = service.open(IDS.website);
        await tick();
        const websiteRequest: TestRequest = http.expectOne(BOARD_URL);
        const internal: Promise<void> = service.open(IDS.internal);
        await tick();
        const internalRequest: TestRequest = http.expectOne(INTERNAL_URL);

        // the board opened first answers late
        websiteRequest.flush(BOARD);
        await website;
        expect(service.board()).toBeUndefined();
        // soft, so the changes below are checked as well
        expect.soft(service.loading()).toBe(true);

        pushChange({ type: 'task-deleted', projectId: IDS.internal, taskId: IDS.texts });
        internalRequest.flush(getInternalBoard());
        await internal;

        expect(service.board()?.tasks.map(task => task.id)).toEqual([IDS.photos, IDS.imprint, IDS.privacy, IDS.hosting]);
        expect(service.loading()).toBe(false);
    });

    test('says that a board opened in place of one still loading failed, when the one opened first fails after it', async () => {
        const [service, http] = setup();
        const website: Promise<void> = service.open(IDS.website);
        await tick();
        const websiteRequest: TestRequest = http.expectOne(BOARD_URL);
        const internal: Promise<void> = service.open(IDS.internal);
        await tick();
        http.expectOne(INTERNAL_URL).flush({ status: 500 }, { status: 500, statusText: 'Error' });
        await internal;
        expect(service.failed()).toBe(true);

        websiteRequest.flush({ status: 500 }, { status: 500, statusText: 'Error' });
        await website;

        expect(service.failed()).toBe(true);
    });

    test('loads the board of no project before one is opened', async () => {
        const [service, http] = setup();

        await service.reload();

        http.verify();
        expect(service.loading()).toBe(false);
    });
});
