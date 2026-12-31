import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomTestingUtilities } from 'testing/dom';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PROJECT_BOARD_WEBSOCKET_EVENT, ProjectRole, TaskCommentModel, TaskModel } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { ANSWER, IDS, PROJECTS_BASE_URL, QUESTION, TEXTS, TEXTS_DETAILS } from '../fixtures/projects.fixtures';
import { ProjectTaskComponent } from './project-task.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-task [taskId]="taskId" [userId]="userId()" (deleted)="deleted.push($event)" />',
    imports: [ProjectTaskComponent]
})
class HostComponent {
    readonly taskId: string = IDS.texts;
    readonly userId: WritableSignal<string | undefined> = signal(undefined);
    readonly deleted: TaskModel[] = [];
}

let websocket: FakeWebsocket;

/**
 * Renders the task for a user whose role on its project the api answers with the board: a member for an editor, a
 * guest otherwise.
 * @param role - The role.
 * @param userId - The id of the user.
 * @param answers - What the api answers.
 * @returns The fixture and its element.
 */
async function render(
    role: ProjectRole,
    userId?: string,
    answers: Record<string, FakeAnswer> = ProjectsBackendUtilities.getAnswers({ role, fullAccess: role === 'editor' })
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.userId.set(userId);
    document.body.append(fixture.nativeElement as HTMLElement);
    await ProjectsTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findSection(root: HTMLElement, heading: string): Element | undefined {
    return [...root.querySelectorAll('section')].find(section => section.querySelector('h3')?.textContent.trim() === heading);
}

function findComments(root: HTMLElement): string[] {
    return [...findSection(root, 'Comments')?.querySelectorAll('li') ?? []].map(comment => ProjectsTestingUtilities.getText(comment));
}

const NEW_COMMENT: TaskCommentModel = {
    ...QUESTION,
    id: 'f6000000-0000-4000-8000-000000000009',
    text: 'Thanks!',
    createdAt: '2026-11-25T08:00:00.000Z'
};

describe('ProjectTaskComponent', () => {
    beforeEach(() => {
        websocket = ProjectsBackendUtilities.createWebsocket();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(websocket) });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('shows an editor the task in the tabs Details, Comments with their count and History, its fields editable', async () => {
        const [, root] = await render('editor');

        expect(ProjectsTestingUtilities.getText(root.querySelector('h2'))).toBe('Write the texts of the services pages');
        expect([...root.querySelectorAll('[role="tab"]')].map(tab => ProjectsTestingUtilities.getText(tab))).toEqual(['Details', 'Comments (2)', 'History']);
        // editable right away, with nothing to save until a field changes
        expect(root.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('Write the texts of the services pages');
        expect(root.querySelector<HTMLInputElement>('input[name="dueOn"]')?.value).toBe('03/01/2027');
        expect(DomTestingUtilities.findButton(root, 'Save').disabled).toBe(true);
        expect(DomTestingUtilities.findButtons(root, 'Edit')).toHaveLength(0);
        expect([...findSection(root, 'Sub-tasks')?.querySelectorAll('a') ?? []].map(link => link.getAttribute('href')))
            .toEqual([`/projects/${IDS.website}/tasks/${IDS.imprint}`]);
        // the times are those of the time zone of the browser, an editor deletes every comment
        const comments: string[] = findComments(root);
        expect(comments).toHaveLength(2);
        expect(comments[0]).toMatch(/^Grace Miller on 11\/24\/2026, \d\d:\d\d [AP]M Can the home page show our opening hours as well\?$/);
        expect(comments[1]).toMatch(/^Jane Doe on 11\/24\/2026, \d\d:\d\d [AP]M \(edited\) Yes, below the summary\. I add them with the texts\.$/);
        expect(findSection(root, 'Comments')?.querySelectorAll('button[aria-label="Delete"]')).toHaveLength(2);
        expect(findSection(root, 'Comments')?.querySelector('strong')?.textContent).toBe('opening hours');
        // who made each change, by the users of the project, the newest first
        const history: string = ProjectsTestingUtilities.getText(root.querySelectorAll('[role="tabpanel"]')[2]);
        expect(history).toContain('John Smith');
        expect(history).toContain('Jane Doe');
    });

    test('shows a viewer the task and its comments, without a control that changes them', async () => {
        const [, root] = await render('viewer');

        expect(ProjectsTestingUtilities.getText(root.querySelector('dl')))
            .toBe('Column To do Due date 03/01/2027 Assigned to Jane Doe Labels Content');
        expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2027-03-01');
        // the first markdown is the description, rendered with its heading and a link that opens safely
        const description: Element | null = root.querySelector('ui-markdown');
        expect(description?.querySelector('h2')?.textContent).toBe('What is needed');
        expect(description?.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer');
        expect(findComments(root)).toHaveLength(2);
        expect(root.querySelectorAll('form')).toHaveLength(0);
        expect(DomTestingUtilities.findButtons(root, 'Edit')).toHaveLength(0);
        expect(DomTestingUtilities.findButtons(root, 'Delete')).toHaveLength(0);
        expect(DomTestingUtilities.findButtons(root, 'Delete the task')).toHaveLength(0);
    });

    test('lets a commenter comment, and change and delete only the comments of their own', async () => {
        const [fixture, root] = await render('commenter', IDS.grace);

        expect(root.querySelectorAll('form')).toHaveLength(1);
        expect(DomTestingUtilities.findButtons(root, 'Edit')).toHaveLength(1);
        expect(DomTestingUtilities.findButtons(root, 'Delete')).toHaveLength(1);
        expect(DomTestingUtilities.findButtons(root, 'Delete the task')).toHaveLength(0);

        await ProjectsTestingUtilities.type(fixture, root.querySelector('textarea[name="comment"]'), ' Thanks! ');
        DomTestingUtilities.findButton(root, 'Comment').click();
        await ProjectsTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}/comments` });
        expect(request.request.body).toEqual({ text: 'Thanks!' });
        request.flush(NEW_COMMENT);
        // the comment arrives live as well, and shows once
        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, { type: 'comment-created', projectId: IDS.website, comment: NEW_COMMENT });
        await ProjectsTestingUtilities.settle(fixture, {});

        expect(findComments(root)).toHaveLength(3);
        expect(findComments(root)[2]).toContain('Thanks!');
        expect(root.querySelector('ngx-project-task > div > p[role="status"]')?.textContent.trim()).toBe('Your comment was added.');
    });

    test('follows the comments of others live, and says once somebody deleted the task', async () => {
        const [fixture, root] = await render('viewer');

        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, { type: 'comment-created', projectId: IDS.website, comment: NEW_COMMENT });
        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, { type: 'comment-deleted', projectId: IDS.website, taskId: IDS.texts, commentId: ANSWER.id });
        await ProjectsTestingUtilities.settle(fixture, {});
        expect(findComments(root).map(comment => comment.includes('Thanks!'))).toEqual([false, true]);

        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, { type: 'task-deleted', projectId: IDS.website, taskId: IDS.texts });
        await ProjectsTestingUtilities.settle(fixture, {});
        expect(ProjectsTestingUtilities.getText(root)).toContain('The task was deleted.');
    });

    test('lets an editor change the task, and loads it again with the change', async () => {
        const [fixture, root] = await render('editor');

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="title"]'), 'Write the texts');
        await ProjectsTestingUtilities.type(fixture, root.querySelector('textarea[name="description"]'), '');
        DomTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}` });
        // only what the user changed, so what somebody else changed meanwhile stays
        // eslint-disable-next-line unicorn/no-null -- the api clears what is null, which the request is checked for
        expect(request.request.body).toEqual({ title: 'Write the texts', description: null });
        request.flush({ ...TEXTS, title: 'Write the texts', description: undefined });
        await ProjectsTestingUtilities.settle(fixture, {
            [`GET ${PROJECTS_BASE_URL}/tasks/${IDS.texts}`]: { status: 200, body: { ...TEXTS_DETAILS, title: 'Write the texts', description: undefined } }
        });

        expect(ProjectsTestingUtilities.getText(root.querySelector('h2'))).toBe('Write the texts');
        expect(root.querySelector<HTMLTextAreaElement>('textarea[name="description"]')?.value).toBe('');
        expect(DomTestingUtilities.findButton(root, 'Save').disabled).toBe(true);
    });

    test('turns the calendars of the assignees on for a task, only in an app whose api writes into them', async () => {
        const [, withoutThem] = await render('editor');
        expect(withoutThem.querySelector('[data-entity-form-key="assigneeCalendars"]')).toBeNull();
        document.body.replaceChildren();
        TestBed.resetTestingModule();
        websocket = ProjectsBackendUtilities.createWebsocket();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(websocket, { assigneeCalendars: true }) });
        const [fixture, root] = await render('editor');

        const offered: string[] = await ProjectsTestingUtilities.select(fixture, root, 'Into the calendars of the assignees', 'On');
        DomTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        expect(offered).toEqual(['As the calendar of the project says', 'On', 'Off']);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}` });
        expect(request.request.body).toEqual({ assigneeCalendars: true });
        request.flush({ ...TEXTS, assigneeCalendars: true });
        await ProjectsTestingUtilities.settle(fixture, {
            [`GET ${PROJECTS_BASE_URL}/tasks/${IDS.texts}`]: { status: 200, body: { ...TEXTS_DETAILS, assigneeCalendars: true } }
        });
    });

    test('takes the values the api saved, which may differ from those sent, and has no changes left', async () => {
        const [fixture, root] = await render('editor');

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="title"]'), '  Write the texts  ');
        DomTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}` });
        expect(request.request.body).toMatchObject({ title: 'Write the texts' });
        request.flush({ ...TEXTS, title: 'Write the texts' });
        await ProjectsTestingUtilities.settle(fixture, {
            [`GET ${PROJECTS_BASE_URL}/tasks/${IDS.texts}`]: { status: 200, body: { ...TEXTS_DETAILS, title: 'Write the texts' } }
        });

        expect(root.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('Write the texts');
        expect(DomTestingUtilities.findButton(root, 'Save').disabled).toBe(true);
    });

    test('keeps the fields an editor changed when somebody else changes the task, and takes the others', async () => {
        const [fixture, root] = await render('editor');

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="title"]'), 'My title');
        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, {
            type: 'task-updated',
            projectId: IDS.website,
            task: { ...TEXTS, title: 'Their title', description: 'Their description' }
        });
        await ProjectsTestingUtilities.settle(fixture, {
            [`GET ${PROJECTS_BASE_URL}/tasks/${IDS.texts}`]: { status: 200, body: { ...TEXTS_DETAILS, title: 'Their title', description: 'Their description' } }
        });

        expect(root.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('My title');
        expect(root.querySelector<HTMLTextAreaElement>('textarea[name="description"]')?.value).toBe('Their description');
        expect(DomTestingUtilities.findButton(root, 'Save').disabled).toBe(false);
    });

    test('says what somebody else saved in a field the editor changed as well, and takes it on request', async () => {
        const [fixture, root] = await render('editor');

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="title"]'), 'My title');
        websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, {
            type: 'task-updated',
            projectId: IDS.website,
            task: { ...TEXTS, title: 'Their title' }
        });
        await ProjectsTestingUtilities.settle(fixture, {
            [`GET ${PROJECTS_BASE_URL}/tasks/${IDS.texts}`]: { status: 200, body: { ...TEXTS_DETAILS, title: 'Their title' } }
        });

        expect(root.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('My title');
        expect(ProjectsTestingUtilities.getText(root.querySelector('[data-entity-form-key="title"] p'))).toBe('Someone else changed this meanwhile to: Their title');

        DomTestingUtilities.findButton(root, 'Use theirs').click();
        await ProjectsTestingUtilities.render(fixture);

        expect(root.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('Their title');
        expect(DomTestingUtilities.findButton(root, 'Save').disabled).toBe(true);
    });

    test('sends the day the input shows as the day the task is due on', async () => {
        const [fixture, root] = await render('editor');

        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="dueOn"]'), '03/15/2027');
        DomTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}` });
        expect(request.request.body).toMatchObject({ dueOn: '2027-03-15' });
    });

    test('deletes the task after asking, and says so', async () => {
        const [fixture, root] = await render('editor');

        DomTestingUtilities.findButton(root, 'Delete the task').click();
        await ProjectsTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        expect(ProjectsTestingUtilities.getText(dialog)).toContain('Delete this task?');
        DomTestingUtilities.findButton(dialog ?? document, 'Delete').click();
        await ProjectsTestingUtilities.render(fixture);

        HttpTestingUtilities.flushNoContent(
            TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: `${PROJECTS_BASE_URL}/tasks/${IDS.texts}` })
        );
        await ProjectsTestingUtilities.settle(fixture, {});

        expect(ProjectsTestingUtilities.getText(root)).toContain('The task was deleted.');
        expect(fixture.componentInstance.deleted.map(task => task.id)).toEqual([IDS.texts]);
    });
});