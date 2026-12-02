import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { beforeEach, describe, expect, test } from 'vitest';

import { WEB_DAV_CONNECTIONS, WEB_DAV_CONNECTIONS_BASE_URL } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { IDS, PROJECTS_BASE_URL, WEBSITE_CALENDAR } from '../fixtures/projects.fixtures';
import { ProjectCalendarComponent } from './project-calendar.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-project-calendar [projectId]="projectId()" [canManage]="canManage()" />',
    imports: [ProjectCalendarComponent]
})
class HostComponent {
    readonly projectId: WritableSignal<string | undefined> = signal(IDS.website);
    readonly canManage: WritableSignal<boolean> = signal(true);
}

/**
 * Renders the calendar, in an app with the routes of the WebDAV connections or without.
 * @param projectId - The project, or undefined for the tenant.
 * @param canManage - Whether the user changes the calendar.
 * @param connections - What the routes of the WebDAV connections answer, or undefined for an app without them.
 * @returns The fixture and the element of the host.
 */
async function render(
    projectId: string | undefined,
    canManage: boolean,
    connections?: FakeAnswer
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    if (connections != undefined) {
        TestBed.configureTestingModule({ providers: [provideWebDavConfig({ baseUrl: WEB_DAV_CONNECTIONS_BASE_URL })] });
    }
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.projectId.set(projectId);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await ProjectsTestingUtilities.settle(fixture, {
        ...ProjectsBackendUtilities.getAnswers(),
        ...connections == undefined ? {} : { [`GET ${WEB_DAV_CONNECTIONS_BASE_URL}`]: connections }
    });
    return [fixture, fixture.nativeElement as HTMLElement];
}

/**
 * What the routes of the WebDAV connections answer: the connections of the agency.
 */
const CONNECTIONS: FakeAnswer = { status: 200, body: WEB_DAV_CONNECTIONS };

/**
 * Saves the form, and answers its request with the calendar of the website.
 * @param fixture - The fixture.
 * @param root - The element of the host.
 * @returns What the form sent.
 */
async function save(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<unknown> {
    ProjectsTestingUtilities.findButton(root, 'Save').click();
    await ProjectsTestingUtilities.render(fixture);
    const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/${IDS.website}/calendar` });
    // a copy, as every answer of the api is
    request.flush(structuredClone(WEBSITE_CALENDAR));
    await ProjectsTestingUtilities.settle(fixture, {});
    return request.request.body;
}

describe('ProjectCalendarComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket()) });
    });

    test('shows what applies to a project, and which of it is taken from above', async () => {
        const [, root] = await render(IDS.website, false, CONNECTIONS);

        expect(ProjectsTestingUtilities.getText(root.querySelector('h2'))).toBe('Working calendar');
        expect([...root.querySelectorAll('dd')].map(value => ProjectsTestingUtilities.getText(value))).toEqual([
            'Monday, Tuesday, Wednesday, Thursday, and Friday (As above)',
            'de-nw',
            'Moves to the working day before (As above)',
            'calendars/agency/projects on Nextcloud (As above)'
        ]);
        expect(root.querySelectorAll('form')).toHaveLength(0);
    });

    /* eslint-disable unicorn/no-null -- the api takes a value from above when it is null, which the requests are checked for */
    test('changes what a project sets itself, with null for what it takes from above', async () => {
        const [fixture, root] = await render(IDS.website, true);

        // the values from above show next to their checkbox, and the holidays are set by the project
        expect(ProjectsTestingUtilities.getText(root.querySelector('fieldset'))).toContain('Above: Monday, Tuesday, Wednesday, Thursday, and Friday');
        expect(root.querySelector<HTMLInputElement>('input[name="holidayCalendarId"]')?.value).toBe('de-nw');
        // in an app without the routes of the WebDAV connections, the calendar of the due dates is not changed here
        expect(root.querySelector('input[name="inheritCalendarSync"]')).toBeNull();
        root.querySelector<HTMLInputElement>('input[name="inheritWeekdays"]')?.click();
        await ProjectsTestingUtilities.render(fixture);
        // Saturday is a working day as well
        [...root.querySelectorAll('fieldset')][0]?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[6]?.click();
        await ProjectsTestingUtilities.render(fixture);
        ProjectsTestingUtilities.findButton(root, 'Save').click();
        await ProjectsTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url: `${PROJECTS_BASE_URL}/${IDS.website}/calendar` });
        expect(request.request.body).toEqual({ workingWeekdays: [1, 2, 3, 4, 5, 6], holidayCalendarId: 'de-nw', nonWorkingDay: null });
        request.flush({ ...WEBSITE_CALENDAR, own: { ...WEBSITE_CALENDAR.own, workingWeekdays: [1, 2, 3, 4, 5, 6] } });
        await ProjectsTestingUtilities.settle(fixture, {});
        expect(root.querySelector('ngx-project-calendar > div > p[role="status"]')?.textContent.trim()).toBe('The working calendar was saved.');
    });

    test('writes the due dates of a project into a calendar of its own, by a connection of the tenant and its path', async () => {
        const [fixture, root] = await render(IDS.website, true, CONNECTIONS);
        const fieldset: HTMLFieldSetElement | undefined = [...root.querySelectorAll('fieldset')][3];
        expect(ProjectsTestingUtilities.getText(fieldset)).toContain('Above: calendars/agency/projects on Nextcloud');
        expect(root.querySelector('input[name="calendarPath"]')).toBeNull();

        root.querySelector<HTMLInputElement>('input[name="inheritCalendarSync"]')?.click();
        await ProjectsTestingUtilities.render(fixture);
        // what applies is where the form starts
        expect(root.querySelector<HTMLInputElement>('input[name="calendarPath"]')?.value).toBe('calendars/agency/projects');
        const offered: string[] = await ProjectsTestingUtilities.select(fixture, root, 'Connection', 'Office server');
        await ProjectsTestingUtilities.type(fixture, root.querySelector<HTMLInputElement>('input[name="calendarPath"]'), ' calendars/agency/website ');

        expect(offered).toEqual(['None', 'Nextcloud', 'Office server']);
        expect(await save(fixture, root)).toEqual({
            workingWeekdays: null,
            holidayCalendarId: 'de-nw',
            nonWorkingDay: null,
            calendarSync: { target: { connectionId: IDS.officeServer, calendarPath: 'calendars/agency/website' } }
        });
    });

    test('writes the due dates of a project into no calendar, and takes the calendar from above again', async () => {
        const [fixture, root] = await render(IDS.website, true, CONNECTIONS);
        root.querySelector<HTMLInputElement>('input[name="inheritCalendarSync"]')?.click();
        await ProjectsTestingUtilities.render(fixture);

        await ProjectsTestingUtilities.select(fixture, root, 'Connection', 'None');

        expect(root.querySelector('input[name="calendarPath"]')).toBeNull();
        expect(await save(fixture, root)).toEqual(expect.objectContaining({ calendarSync: { target: null } }));
        // the answer takes it from above, which the form shows again
        expect(root.querySelector<HTMLInputElement>('input[name="inheritCalendarSync"]')?.checked).toBe(true);
        expect(await save(fixture, root)).toEqual(expect.objectContaining({ calendarSync: null }));
    });
    /* eslint-enable unicorn/no-null */

    test('shows the calendar of the tenant without a project', async () => {
        const [, root] = await render(undefined, false, CONNECTIONS);

        expect(ProjectsTestingUtilities.getText(root.querySelector('h2'))).toBe('Working calendar of all projects');
        expect(ProjectsTestingUtilities.getText(root.querySelectorAll('dd')[1])).toBe('None (As above)');
        expect(ProjectsTestingUtilities.getText(root.querySelectorAll('dd')[2])).toBe('Moves to the working day before');
        expect(ProjectsTestingUtilities.getText(root.querySelectorAll('dd')[3])).toBe('calendars/agency/projects on Nextcloud');
    });

    test('shows the calendar of the due dates by the id of its connection to a user who may not list the connections', async () => {
        const [, root] = await render(IDS.website, false, { status: 403, body: { status: 403, name: 'ForbiddenError', message: 'Forbidden', paragraphs: ['Forbidden'] } });

        expect(ProjectsTestingUtilities.getText(root.querySelectorAll('dd')[3])).toBe(`calendars/agency/projects on ${IDS.nextcloud} (As above)`);
        // the calendar itself loaded all the same
        expect(root.querySelector('[role="alert"]')).toBeNull();
    });
});