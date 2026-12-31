import { TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ProjectsService } from '@service-soft/ngx-projects/api';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { HOSTING, IDS, PROJECTS_BASE_URL, PRIVACY, TEXTS } from '../fixtures/projects.fixtures';
import { ProjectTasksComponent } from './project-tasks.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-tasks label="My tasks" [assigneeId]="assigneeId" [compact]="compact()" [pageSize]="pageSize()" />',
    imports: [ProjectTasksComponent]
})
class HostComponent {
    readonly assigneeId: string = IDS.jane;

    readonly compact: WritableSignal<boolean> = signal(false);

    readonly pageSize: WritableSignal<number | undefined> = signal(undefined);
}

const TASKS_URL: string = `${PROJECTS_BASE_URL}/tasks`;

// the open tasks of Jane, the soonest due first, and with the done ones, as the api answers them.
function getAnswers(totalAmount: number = 2): Record<string, FakeAnswer> {
    return {
        ...ProjectsBackendUtilities.getAnswers(),
        [`GET ${TASKS_URL}`]: { status: 200, body: { items: [PRIVACY, TEXTS], totalAmount } },
        [`GET ${TASKS_URL}?done=false`]: { status: 200, body: { items: [PRIVACY, TEXTS], totalAmount } },
        [`GET ${TASKS_URL}?search=nothing`]: ProjectsBackendUtilities.getPage([]),
        [`GET ${TASKS_URL}?done=false&search=nothing`]: ProjectsBackendUtilities.getPage([]),
        [`GET ${TASKS_URL}?done=true`]: ProjectsBackendUtilities.getPage([HOSTING])
    };
}

// a filter is only sent once the user stopped typing or choosing
async function waitForFilter(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 350));
}

// the input of the filter of a column, which only screen readers read the label of
function findFilterInput(root: HTMLElement, label: string): HTMLInputElement | null {
    const id: string | undefined = [...root.querySelectorAll('label')].find(element => element.textContent.trim() === label)?.htmlFor;
    return root.querySelector<HTMLInputElement>(`input[id="${id ?? ''}"]`);
}

function findTasksRequest(requests: TestRequest[]): TestRequest | undefined {
    return requests.filter(request => request.request.url === TASKS_URL).at(-1);
}

function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => ProjectsTestingUtilities.getText(row));
}

// the empty state of the list, which hides the one of the table after it.
function getEmptyState(root: HTMLElement): string {
    return ProjectsTestingUtilities.getText(root.querySelector('tbody ui-empty-state'));
}

describe('ProjectTasksComponent', () => {
    let fixture: ComponentFixture<HostComponent>;
    let root: HTMLElement;
    let errors: unknown[];

    beforeEach(() => {
        // the privacy policy was due on the 20th, so it is overdue
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-25T10:00:00') });
        errors = [];
        TestBed.configureTestingModule({
            providers: [...ProjectsTestingUtilities.getProviders(new FakeWebsocket()), ErrorHandlerTestingUtilities.provideErrorList(errors)]
        });
        fixture = TestBed.createComponent(HostComponent);
        root = fixture.nativeElement as HTMLElement;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('lists the open tasks of the assignee with their project and due date, each linking to its board', async () => {
        const requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, getAnswers());

        expect(findTasksRequest(requests)?.request.params.toString()).toBe(`page=1&limit=20&assigneeId=${IDS.jane}&done=false`);
        expect(ProjectsTestingUtilities.getText(root.querySelector('ui-table-label-row p'))).toBe('My tasks');
        expect(getRows(root)).toEqual([
            'Title Check the privacy policy Project External › Customer GmbH › Website Due 11/20/2026 Overdue Status Open',
            'Title Write the texts of the services pages Project External › Customer GmbH › Website Due 03/01/2027 Status Open'
        ]);
        // which opens it in a dialog over the board
        expect(root.querySelector('tbody a')?.getAttribute('href')).toBe(`/projects/${IDS.website}/tasks/${IDS.privacy}`);
        expect(root.querySelector('tbody time')?.getAttribute('datetime')).toBe('2026-11-20');
    });

    test('opens a task on its board by a click anywhere on its row', async () => {
        const router: Router = TestBed.inject(Router);
        router.resetConfig([{ path: '**', children: [] }]);
        await ProjectsTestingUtilities.settle(fixture, getAnswers());

        root.querySelector<HTMLElement>('tbody tr td:nth-child(2)')?.click();
        await fixture.whenStable();

        expect(router.url).toBe(`/projects/${IDS.website}/tasks/${IDS.privacy}`);
    });

    test('searches the titles and descriptions by the filter of the title, and lists the done ones by the filter of the status', async () => {
        await ProjectsTestingUtilities.settle(fixture, getAnswers());

        await ProjectsTestingUtilities.type(fixture, findFilterInput(root, 'Filter Title'), 'nothing');
        await waitForFilter();
        let requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, getAnswers());
        expect(findTasksRequest(requests)?.request.params.get('search')).toBe('nothing');
        expect(getEmptyState(root)).toBe('No task matches the search.');

        await ProjectsTestingUtilities.type(fixture, findFilterInput(root, 'Filter Title'), '');
        expect(await ProjectsTestingUtilities.select(fixture, root, 'Filter Status', 'Done')).toEqual(['All', 'Open', 'Done']);
        await waitForFilter();
        requests = await ProjectsTestingUtilities.settle(fixture, getAnswers());
        expect(findTasksRequest(requests)?.request.params.toString()).toBe(`page=1&limit=20&assigneeId=${IDS.jane}&done=true`);
        expect(getRows(root)).toEqual(['Title Set up the hosting Project External › Customer GmbH › Website Due Status Done']);
    });

    test('loads the tasks and their projects again once a project changed, like when one is deleted', async () => {
        await ProjectsTestingUtilities.settle(fixture, getAnswers());

        void TestBed.inject(ProjectsService).deleteProject(IDS.website);
        const requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, {
            ...getAnswers(),
            [`DELETE ${PROJECTS_BASE_URL}/${IDS.website}`]: { status: 204 }
        });

        expect(requests.map(request => `${request.request.method} ${request.request.url}`)).toEqual(expect.arrayContaining([
            `DELETE ${PROJECTS_BASE_URL}/${IDS.website}`,
            `GET ${TASKS_URL}`
        ]));
    });

    test('says when there is no open task', async () => {
        await ProjectsTestingUtilities.settle(fixture, { ...getAnswers(), [`GET ${TASKS_URL}?done=false`]: ProjectsBackendUtilities.getPage([]) });

        expect(getEmptyState(root)).toBe('There is no open task.');
    });

    test('shows the first page alone in compact, like on a dashboard', async () => {
        fixture.componentInstance.compact.set(true);
        fixture.componentInstance.pageSize.set(5);

        const requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, getAnswers(25));

        expect(findTasksRequest(requests)?.request.params.toString()).toBe(`page=1&limit=5&assigneeId=${IDS.jane}&done=false`);
        expect(getRows(root)).toHaveLength(2);
        expect(root.querySelector('ui-table-label-row p')).toBeNull();
        expect(root.querySelector('input')).toBeNull();
        expect(root.querySelector('ui-pagination')).toBeNull();
    });

    test('takes how many tasks a page has from the config while pageSize is undefined, as a router binding its data sets it', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { tasksPageSize: 10 }) });
        fixture = TestBed.createComponent(HostComponent);

        const requests: TestRequest[] = await ProjectsTestingUtilities.settle(fixture, getAnswers());

        expect(findTasksRequest(requests)?.request.params.toString()).toBe(`page=1&limit=10&assigneeId=${IDS.jane}&done=false`);
    });

    test('says when the tasks couldn\'t be loaded', async () => {
        await ProjectsTestingUtilities.settle(fixture, {
            ...getAnswers(),
            [`GET ${TASKS_URL}?done=false`]: { status: 503, body: { status: 503, message: 'Unavailable' } }
        });

        expect(errors).toHaveLength(1);
        expect(ProjectsTestingUtilities.getText(root.querySelector('tbody ui-empty-state:last-child'))).toBe('This list couldn\'t be loaded.');
    });
});