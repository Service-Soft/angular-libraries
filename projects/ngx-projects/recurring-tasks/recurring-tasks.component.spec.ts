import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeWebsocket } from 'testing/websocket';
import { beforeEach, describe, expect, test } from 'vitest';
import { ProjectCallerAccessModel, ProjectRole } from 'zibri-contract';

import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { IDS, MEMBER_ACCESS, PROJECTS_BASE_URL } from '../fixtures/projects.fixtures';
import { RecurringTasksComponent } from './recurring-tasks.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-recurring-tasks [projectId]="projectId" />',
    imports: [RecurringTasksComponent]
})
class HostComponent {
    readonly projectId: string = IDS.website;
}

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
    return [...root.querySelectorAll('ul > li')].map(row => ProjectsTestingUtilities.getText(row.querySelector('div')));
}

describe('RecurringTasksComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket()) });
    });

    test('writes when each recurring task is due in words, from and until when, and how long ahead', async () => {
        const [, root] = await render();

        expect(findRows(root)).toEqual([
            'Back up the laptops Paused Every week, on Monday and Friday From 01/01/2027 · Created 14 days ahead',
            'File the annual return Every year, in July, on day 31 From 01/01/2027 · Created 30 days ahead',
            'Send the report to the customer Every 3 months, on the last day From 01/01/2027 until 12/31/2028 · Created 14 days ahead'
        ]);
    });

    test('adds a recurring task of the form, with only the values its unit takes', async () => {
        const [fixture, root] = await render();

        ProjectsTestingUtilities.findButton(root, 'Add a recurring task').click();
        await ProjectsTestingUtilities.render(fixture);
        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="title"]'), 'Pay the VAT');
        await ProjectsTestingUtilities.select(fixture, root, 'Unit', 'Months');
        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="every"]'), '3');
        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="dayOfMonth"]'), '10');
        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="startsOn"]'), '01/10/2027');
        await ProjectsTestingUtilities.type(fixture, root.querySelector('input[name="leadTimeInDays"]'), '7');
        ProjectsTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${PROJECTS_BASE_URL}/${IDS.website}/recurring-tasks` });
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
    });

    test('pauses a recurring task and resumes a paused one', async () => {
        const [fixture, root] = await render();
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);

        ProjectsTestingUtilities.findButton(root, 'Resume').click();
        await ProjectsTestingUtilities.render(fixture);
        expect(controller.expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.backup}` }).request.body).toEqual({ paused: false });

        ProjectsTestingUtilities.findButtons(root, 'Pause')[0]?.click();
        await ProjectsTestingUtilities.render(fixture);
        expect(controller.expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.filing}` }).request.body).toEqual({ paused: true });
    });

    test('changes a recurring task with the form, filled with its values', async () => {
        const [fixture, root] = await render();

        ProjectsTestingUtilities.findButtons(root, 'Edit')[1]?.click();
        await ProjectsTestingUtilities.render(fixture);
        expect(root.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('File the annual return');
        ProjectsTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/recurring-tasks/${IDS.filing}` });
        expect(request.request.body).toMatchObject({
            recurrence: { every: 1, unit: 'year', month: 7, dayOfMonth: 31 },
            // the day the api answered as its midnight UTC, sent back as the day it is
            startsOn: '2027-01-01',
            leadTimeInDays: 30,
            nonWorkingDay: 'previous'
        });
    });

    test.for<ProjectRole>(['viewer', 'commenter'])('shows a guest the api answers as a %s the recurring tasks without a control that changes them', async role => {
        const [, root] = await render({ role, fullAccess: false });

        expect(findRows(root)).toHaveLength(3);
        expect(root.querySelectorAll('button')).toHaveLength(0);
    });

    test('shows a member who reads every project the recurring tasks without a control that changes them', async () => {
        const [, root] = await render({ role: 'viewer', fullAccess: true });

        expect(findRows(root)).toHaveLength(3);
        expect(root.querySelectorAll('button')).toHaveLength(0);
    });
});