import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { DomTestingUtilities } from 'testing/dom';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { beforeEach, describe, expect, test } from 'vitest';
import { ProjectCalendarModel } from 'zibri-contract';

import { WEB_DAV_CONNECTIONS, WEB_DAV_CONNECTIONS_BASE_URL } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { ProjectsBackendUtilities } from '../fixtures/projects-backend.utilities';
import { ProjectsTestingUtilities } from '../fixtures/projects-testing.utilities';
import { IDS, PROJECTS_BASE_URL, TENANT_CALENDAR, WEBSITE_CALENDAR } from '../fixtures/projects.fixtures';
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
 * Finds the field of a property of the form.
 * @param root - The element of the host.
 * @param key - The property.
 * @returns The field.
 * @throws {Error} When the form has no field of it.
 */
function findField(root: HTMLElement, key: string): HTMLElement {
    const field: HTMLElement | null = root.querySelector(`[data-entity-form-key="${key}"]`);
    if (field == undefined) {
        throw new Error(`There is no field of ${key}.`);
    }
    return field;
}

/**
 * Saves the form, and answers its request with the calendar of the website, or the one of the tenant.
 * @param fixture - The fixture.
 * @param root - The element of the host.
 * @param calendar - The calendar to answer, the website's by default.
 * @returns What the form sent.
 */
async function save(fixture: ComponentFixture<HostComponent>, root: HTMLElement, calendar: ProjectCalendarModel = WEBSITE_CALENDAR): Promise<unknown> {
    DomTestingUtilities.findButton(root, 'Save').click();
    await ProjectsTestingUtilities.render(fixture);
    const url: string = calendar.projectId == undefined ? `${PROJECTS_BASE_URL}/calendar` : `${PROJECTS_BASE_URL}/${calendar.projectId}/calendar`;
    const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH', url });
    // a copy, as every answer of the api is
    request.flush(structuredClone(calendar));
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
    test('changes what a project sets itself, sending only what changed, with null for what it takes from above', async () => {
        const [fixture, root] = await render(IDS.website, true);

        // the weekdays from above show, and the empty fields say what they take from above
        expect(findField(root, 'inheritWeekdays').querySelector<HTMLInputElement>('input')?.checked).toBe(true);
        expect([...findField(root, 'workingWeekdays').querySelectorAll<HTMLInputElement>('input')].map(day => day.disabled)).not.toContain(false);
        expect(root.querySelector<HTMLInputElement>('input[name="holidayCalendarId"]')?.value).toBe('de-nw');
        expect(ProjectsTestingUtilities.getText(findField(root, 'nonWorkingDay'))).toContain('Above: Moves to the working day before');
        // in an app without the routes of the WebDAV connections, the calendar of the due dates is not changed here
        expect(root.querySelector('[data-entity-form-key="calendarConnectionId"]')).toBeNull();
        findField(root, 'inheritWeekdays').querySelector<HTMLInputElement>('input')
            ?.click();
        await ProjectsTestingUtilities.render(fixture);
        // Saturday is a working day as well
        findField(root, 'workingWeekdays').querySelectorAll<HTMLInputElement>('input')[5]?.click();
        await ProjectsTestingUtilities.type(fixture, root.querySelector<HTMLInputElement>('input[name="holidayCalendarId"]'), '');
        expect(root.querySelector<HTMLInputElement>('input[name="holidayCalendarId"]')?.placeholder).toBe('Above: None');

        expect(await save(fixture, root)).toEqual({ workingWeekdays: [1, 2, 3, 4, 5, 6], holidayCalendarId: null });
        expect(root.querySelector('ngx-project-calendar > div > p[role="status"]')?.textContent.trim()).toBe('The working calendar was saved.');
    });

    test('writes the due dates of a project into a calendar of its own, by a connection of the tenant and its path', async () => {
        const [fixture, root] = await render(IDS.website, true, CONNECTIONS);
        expect(ProjectsTestingUtilities.getText(findField(root, 'calendarConnectionId'))).toContain('Above: calendars/agency/projects on Nextcloud');
        expect(root.querySelector('input[name="calendarPath"]')).toBeNull();

        const offered: string[] = await ProjectsTestingUtilities.select(fixture, root, 'Calendar of the due dates', 'Office server');
        // a calendar chosen here starts at the path of the one from above
        expect(root.querySelector<HTMLInputElement>('input[name="calendarPath"]')?.value).toBe('calendars/agency/projects');
        await ProjectsTestingUtilities.type(fixture, root.querySelector<HTMLInputElement>('input[name="calendarPath"]'), ' calendars/agency/website ');

        // the first takes it from above again
        expect(offered).toEqual(['Above: calendars/agency/projects on Nextcloud', 'None', 'Nextcloud', 'Office server']);
        expect(await save(fixture, root)).toEqual({
            calendarSync: { target: { connectionId: IDS.officeServer, calendarPath: 'calendars/agency/website' } }
        });
    });

    test('writes the due dates of a project into no calendar', async () => {
        const [fixture, root] = await render(IDS.website, true, CONNECTIONS);

        await ProjectsTestingUtilities.select(fixture, root, 'Calendar of the due dates', 'None');

        expect(root.querySelector('input[name="calendarPath"]')).toBeNull();
        expect(await save(fixture, root)).toEqual({ calendarSync: { target: null } });
        // the answer takes it from above, which the empty field says again
        expect(ProjectsTestingUtilities.getText(findField(root, 'calendarConnectionId'))).toContain('Above: calendars/agency/projects on Nextcloud');
    });

    test('takes the calendar of the due dates of the tenant from above again, which is none', async () => {
        const [fixture, root] = await render(undefined, true, CONNECTIONS);
        expect(root.querySelector<HTMLInputElement>('input[name="calendarPath"]')?.value).toBe('calendars/agency/projects');

        await ProjectsTestingUtilities.select(fixture, root, 'Calendar of the due dates', 'Above: None');

        expect(root.querySelector('input[name="calendarPath"]')).toBeNull();
        expect(await save(fixture, root, TENANT_CALENDAR)).toEqual({ calendarSync: null });
    });

    test('turns the calendars of the assignees off for a project, and takes it from above again with nothing chosen', async () => {
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { assigneeCalendars: true }) });
        const [fixture, root] = await render(IDS.website, true);
        expect(ProjectsTestingUtilities.getText(findField(root, 'assigneeCalendars'))).toContain('Above: On');

        const offered: string[] = await ProjectsTestingUtilities.select(fixture, root, 'Into the calendars of the assignees', 'Off');

        expect(offered).toEqual(['Above: On', 'On', 'Off']);
        const turnedOff: ProjectCalendarModel = {
            ...WEBSITE_CALENDAR,
            own: { ...WEBSITE_CALENDAR.own, assigneeCalendars: false },
            effective: { ...WEBSITE_CALENDAR.effective, assigneeCalendars: false }
        };
        expect(await save(fixture, root, turnedOff)).toEqual({ assigneeCalendars: false });

        await ProjectsTestingUtilities.select(fixture, root, 'Into the calendars of the assignees', 'Above: On');
        expect(await save(fixture, root)).toEqual({ assigneeCalendars: null });
    });
    /* eslint-enable unicorn/no-null */

    test('shows the calendars of the assignees only in an app whose api writes into them', async () => {
        const [, withoutThem] = await render(IDS.website, true);
        expect(withoutThem.querySelector('[data-entity-form-key="assigneeCalendars"]')).toBeNull();
        document.body.replaceChildren();

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { assigneeCalendars: true }) });
        const [, root] = await render(IDS.website, false);
        expect([...root.querySelectorAll('dt')].map(label => ProjectsTestingUtilities.getText(label)).at(-1)).toBe('Into the calendars of the assignees');
        expect(ProjectsTestingUtilities.getText([...root.querySelectorAll('dd')].at(-1))).toBe('On (As above)');
    });

    test('takes whether the user changes the calendar from the config for canManage set to undefined, as a router binding its data to it does', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket(), { canManage: true }) });
        const fixture: ComponentFixture<ProjectCalendarComponent> = TestBed.createComponent(ProjectCalendarComponent);
        fixture.componentRef.setInput('projectId', IDS.website);
        fixture.componentRef.setInput('canManage', undefined);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        document.body.append(root);
        await ProjectsTestingUtilities.settle(fixture, ProjectsBackendUtilities.getAnswers());

        expect(root.querySelector('form')).not.toBeNull();
        expect(DomTestingUtilities.findButtons(root, 'Save')).toHaveLength(1);
    });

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

    test('says where the calendar of the due dates comes from while the tenant has no connection', async () => {
        const hint: string = 'The due dates are written into a calendar once a connection to a server of calendars, like a Nextcloud, is added.';
        const [, root] = await render(undefined, true, { status: 200, body: [] });

        expect(root.querySelector('[data-entity-form-key="calendarConnectionId"]')).toBeNull();
        expect(ProjectsTestingUtilities.getText(root)).toContain(hint);
    });

    test('says nothing of the connections in an app without them, or to a user who may not list them', async () => {
        const hint: string = 'once a connection to a server of calendars';
        const [, withoutRoutes] = await render(undefined, true);
        expect(ProjectsTestingUtilities.getText(withoutRoutes)).not.toContain(hint);
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: ProjectsTestingUtilities.getProviders(new FakeWebsocket()) });

        const [, forbidden] = await render(undefined, true, { status: 403, body: { status: 403, name: 'ForbiddenError', message: 'Forbidden', paragraphs: ['Forbidden'] } });
        expect(ProjectsTestingUtilities.getText(forbidden)).not.toContain(hint);
    });
});