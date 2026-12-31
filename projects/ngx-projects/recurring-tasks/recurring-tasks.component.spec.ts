import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomTestingUtilities } from 'testing/dom';
import { HttpTestingUtilities } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ProjectCallerAccessModel, ProjectRole } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { IDS, MEMBER_ACCESS, PROJECTS_BASE_URL, RECURRING_TASKS } from '../fixtures/projects.fixtures';
import { RecurringTasksComponent } from './recurring-tasks.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-recurring-tasks [projectId]="projectId" />',
    imports: [RecurringTasksComponent]
})
class HostComponent {
    readonly projectId: string = IDS.website;
}

const LIST_URL: string = `${PROJECTS_BASE_URL}/${IDS.website}/recurring-tasks`;

/**
 * Renders the recurring tasks for a user whose access the api answers with the project.
 * @param access - What the user may do on the project, a member who writes every project by default.
 * @returns The fixture and its element.
 */
async function render(access: ProjectCallerAccessModel = MEMBER_ACCESS): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers(access));
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => ProjectsTestingUtilities.getText(row));
}

// the dialog of a recurring task, which renders into the body, once its form loaded.
async function findDialog(fixture: ComponentFixture<HostComponent>): Promise<HTMLDialogElement> {
    return await vi.waitFor(async () => {
        await ProjectsTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        if (dialog?.querySelector('input[name="title"]') == undefined) {
            throw new Error('The dialog has no form yet.');
        }
        return dialog;
    });
}

function findInput(dialog: HTMLElement, name: string): HTMLInputElement | null {
    return dialog.querySelector<HTMLInputElement>(`input[name="${name}"]`);
}

// answers what the change sent, and the list loaded again after it.
async function answer(fixture: ComponentFixture<HostComponent>, request: TestRequest): Promise<void> {
    request.flush(RECURRING_TASKS[0]);
    await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
}

describe('RecurringTasksComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket()) });
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('writes when each recurring task is due in words, from and until when, and whether it is paused', async () => {
        const [, root] = await render();

        expect(findRows(root)).toEqual([
            'Title Back up the laptops Recurrence Every week, on Monday and Friday Period From 01/01/2027 Status Paused',
            'Title File the annual return Recurrence Every year, in July, on day 31 Period From 01/01/2027 Status',
            'Title Send the report to the customer Recurrence Every 3 months, on the last day Period From 01/01/2027 until 12/31/2028 Status'
        ]);
    });

    test('adds a recurring task in a dialog, with only the fields and values its unit takes', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'Add a recurring task').click();
        const dialog: HTMLDialogElement = await findDialog(fixture);
        // a year at first, which takes a month and a day of it
        expect(findInput(dialog, 'dayOfMonth')).not.toBeNull();
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'title'), 'Pay the VAT');
        await ProjectsTestingUtilities.select(fixture, dialog, 'Unit', 'Months');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'every'), '3');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'dayOfMonth'), '10');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'startsOn'), '01/10/2027');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'leadTimeInDays'), '7');
        DomTestingUtilities.findButton(dialog, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: LIST_URL });
        /* eslint-disable unicorn/no-null -- the api clears what is null, which the request is checked for */
        expect(request.request.body).toEqual({
            title: 'Pay the VAT',
            description: null,
            recurrence: { every: 3, unit: 'month', weekdays: null, dayOfMonth: 10, month: null, until: null, count: null },
            startsOn: '2027-01-10',
            // the time zone of the browser, which the form starts with
            timezone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
            leadTimeInDays: 7,
            nonWorkingDay: null
        });
        /* eslint-enable unicorn/no-null */
        await answer(fixture, request);
    });

    test('adds a recurring task whose occurrences are written into the calendars of their assignees', async () => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { assigneeCalendars: true }) });
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'Add a recurring task').click();
        const dialog: HTMLDialogElement = await findDialog(fixture);
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'title'), 'Pay the VAT');
        await ProjectsTestingUtilities.select(fixture, dialog, 'Unit', 'Months');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'dayOfMonth'), '10');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'startsOn'), '01/10/2027');
        await ProjectsTestingUtilities.select(fixture, dialog, 'Into the calendars of the assignees', 'On');
        DomTestingUtilities.findButton(dialog, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: LIST_URL });
        expect(request.request.body).toEqual(expect.objectContaining({ title: 'Pay the VAT', assigneeCalendars: true }));
        await answer(fixture, request);
    });

    test('takes whether a recurring task writes into the calendars of the assignees from its project again', async () => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { assigneeCalendars: true }) });
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'File the annual return').click();
        const dialog: HTMLDialogElement = await findDialog(fixture);
        await ProjectsTestingUtilities.select(fixture, dialog, 'Into the calendars of the assignees', 'As the calendar of the project says');
        DomTestingUtilities.findButton(dialog, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.filing}` });
        // eslint-disable-next-line unicorn/no-null -- the api takes it from above when it is null, which the request is checked for
        expect(request.request.body).toEqual({ assigneeCalendars: null });
        await answer(fixture, request);
    });

    test('changes a recurring task in its dialog, filled with its values, sending only what changed', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'File the annual return').click();
        const dialog: HTMLDialogElement = await findDialog(fixture);
        expect(findInput(dialog, 'title')?.value).toBe('File the annual return');
        expect(findInput(dialog, 'dayOfMonth')?.value).toBe('31');
        await ProjectsTestingUtilities.type(fixture, findInput(dialog, 'leadTimeInDays'), '21');
        DomTestingUtilities.findButton(dialog, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.filing}` });
        // the recurrence stays untouched, which would create no occurrence before today
        expect(request.request.body).toEqual({ leadTimeInDays: 21 });
        await answer(fixture, request);
    });

    test('pauses a recurring task and resumes a paused one with the icon of its row', async () => {
        const [fixture, root] = await render();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);

        DomTestingUtilities.findButton(root, 'Resume Back up the laptops').click();
        const resumed: TestRequest = await vi.waitFor(() => controller.expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.backup}` }));
        expect(resumed.request.body).toEqual({ paused: false });
        await answer(fixture, resumed);

        DomTestingUtilities.findButton(root, 'Pause File the annual return').click();
        const paused: TestRequest = await vi.waitFor(() => controller.expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.filing}` }));
        expect(paused.request.body).toEqual({ paused: true });
        await answer(fixture, paused);
        expect(root.querySelector('[role="status"]')?.textContent).toContain('Back up the laptops');
    });

    test('pauses the selected recurring tasks that run from the menu above the table, and resumes none of them', async () => {
        const [fixture, root] = await render();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        for (const checkbox of root.querySelectorAll<HTMLInputElement>('ui-table tbody tr input[type="checkbox"]')) {
            checkbox.click();
        }
        await ProjectsTestingUtilities.render(fixture);
        const findItem: (label: string) => HTMLButtonElement | undefined = label => [...root.querySelectorAll<HTMLButtonElement>('ngx-entity-bulk-actions ui-menu-item button')]
            .find(button => button.textContent.trim() === label);

        findItem('Pause')?.click();
        const requests: TestRequest[] = await vi.waitFor<TestRequest[]>(() => {
            const sent: TestRequest[] = controller.match({ method: 'PATCH' });
            expect(sent).toHaveLength(2);
            return sent;
        });
        expect(requests.map(request => request.request.url)).toEqual([
            `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.filing}`,
            `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.report}`
        ]);
        expect(requests.map((request): unknown => request.request.body)).toEqual([{ paused: true }, { paused: true }]);
        for (const request of requests) {
            request.flush(RECURRING_TASKS[1]);
        }
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
    });

    test('deletes a recurring task with the icon of its row, after asking', async () => {
        const [fixture, root] = await render();

        DomTestingUtilities.findButton(root, 'Delete Send the report to the customer').click();
        const question: HTMLDialogElement = await vi.waitFor(async () => {
            await ProjectsTestingUtilities.render(fixture);
            const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
            if (dialog == undefined) {
                throw new Error('No question yet.');
            }
            return dialog;
        });
        expect(ProjectsTestingUtilities.getText(question)).toContain('Delete this recurring task?');
        DomTestingUtilities.findButton(question, 'Delete').click();

        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne({ method: 'DELETE', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.report}` }));
        HttpTestingUtilities.flushNoContent(request);
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());
    });

    test.for<ProjectRole>(['viewer', 'commenter'])('shows a guest the api answers as a %s the recurring tasks to open, without a control that changes them', async role => {
        const [, root] = await render({ role, fullAccess: false });

        expect(findRows(root)).toHaveLength(3);
        // the titles that open the recurring tasks read-only
        expect([...root.querySelectorAll('button')].map(button => button.textContent.trim())).toEqual(RECURRING_TASKS.map(task => task.title));
    });

    test('shows a member who reads every project the recurring tasks without a control that changes them', async () => {
        const [, root] = await render({ role: 'viewer', fullAccess: true });

        expect([...root.querySelectorAll('button')].map(button => button.textContent.trim())).toEqual(RECURRING_TASKS.map(task => task.title));
    });
});