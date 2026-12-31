import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogTestingUtilities } from 'testing/dialog';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { WebDavConnectionKind } from 'zibri-contract';

import { FakeCalendarConnectionBackendOptions } from '../fixtures/fake-calendar-connection-backend-options.model';
import { FakeCalendarConnectionBackend } from '../fixtures/fake-calendar-connection-backend.model';
import { WebDavTestingUtilities } from '../fixtures/web-dav-testing.utilities';
import { CALENDAR_CONNECTION, CALENDAR_PATH, PAUSED_CALENDAR_CONNECTION, WEB_DAV_PASSWORD } from '../fixtures/web-dav.fixtures';
import { CalendarConnectionComponent } from './calendar-connection.component';

let backend: FakeCalendarConnectionBackend;

const errors: unknown[] = [];

/**
 * Renders the calendar connection against a fake backend.
 * @param options - How the backend answers, by default a server that accepts only WEB_DAV_PASSWORD.
 * @returns The fixture and its element.
 */
async function render(
    options: FakeCalendarConnectionBackendOptions = { password: WEB_DAV_PASSWORD }
): Promise<[ComponentFixture<CalendarConnectionComponent>, HTMLElement]> {
    backend = new FakeCalendarConnectionBackend(options);
    TestBed.configureTestingModule({
        providers: [...WebDavTestingUtilities.getCalendarConnectionProviders(backend), ErrorHandlerTestingUtilities.provideErrorList(errors)]
    });
    const fixture: ComponentFixture<CalendarConnectionComponent> = TestBed.createComponent(CalendarConnectionComponent);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settle(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the fake backend answers at once, but the view, its dialogs and the options of the server load in steps
async function settle(fixture: ComponentFixture<CalendarConnectionComponent>): Promise<void> {
    for (let step: number = 0; step < 3; step++) {
        await WebDavTestingUtilities.render(fixture);
    }
}

// the dialog service renders the dialogs into the body.
function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

// waits for the dialog of the connection, once the servers to choose from loaded.
async function waitForForm(fixture: ComponentFixture<CalendarConnectionComponent>): Promise<HTMLDialogElement> {
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const found: HTMLDialogElement | undefined = findDialog();
        if ((found?.querySelector<HTMLSelectElement>('select[name="kind"]')?.options.length ?? 0) < 2) {
            throw new Error('The form did not open.');
        }
        return found as HTMLDialogElement;
    });
    await settle(fixture);
    return dialog;
}

async function type(fixture: ComponentFixture<CalendarConnectionComponent>, dialog: HTMLDialogElement, name: string, value: string): Promise<void> {
    FormTestingUtilities.type(dialog, name, value);
    await settle(fixture);
}

// the field of a password has no name, so a draft of the form never keeps it
async function typePassword(fixture: ComponentFixture<CalendarConnectionComponent>, dialog: HTMLDialogElement, value: string): Promise<void> {
    const input: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(dialog, 'Password');
    if (input == undefined) {
        throw new Error('There is no password.');
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle(fixture);
}

async function save(fixture: ComponentFixture<CalendarConnectionComponent>, dialog: HTMLDialogElement): Promise<void> {
    FormTestingUtilities.click(dialog, 'Save');
    await settle(fixture);
}

async function waitForClosed(fixture: ComponentFixture<CalendarConnectionComponent>): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect(findDialog()).toBeUndefined();
    });
    await settle(fixture);
}

async function click(fixture: ComponentFixture<CalendarConnectionComponent>, root: HTMLElement, name: string): Promise<void> {
    DomTestingUtilities.findButton(root, name).click();
    await settle(fixture);
}

function getSummary(root: HTMLElement): string {
    return WebDavTestingUtilities.getText(root.querySelector('dl'));
}

function getStatus(root: HTMLElement): string {
    return WebDavTestingUtilities.getText(root.querySelector('[role="status"]'));
}

describe('CalendarConnectionComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        errors.length = 0;
        document.body.replaceChildren();
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
    });

    test('connects a calendar in a dialog once the api reached it, and shows it without its password', async () => {
        const [fixture, root] = await render();
        expect(WebDavTestingUtilities.getText(root.querySelector('ui-heading'))).toBe('Your calendar');
        expect(WebDavTestingUtilities.getText(root.querySelector('ui-empty-state'))).toContain('You haven\'t connected a calendar.');

        await click(fixture, root, 'Connect a calendar');
        const dialog: HTMLDialogElement = await waitForForm(fixture);
        expect(FormTestingUtilities.getText(dialog, 'h2')).toBe('Connect a calendar');
        WebDavTestingUtilities.choose(dialog, 'kind', 'Nextcloud');
        await type(fixture, dialog, 'url', 'https://cloud.example.com/remote.php/dav/');
        await type(fixture, dialog, 'username', 'ada');
        await typePassword(fixture, dialog, WEB_DAV_PASSWORD);
        await type(fixture, dialog, 'calendarPath', CALENDAR_PATH);
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'POST')?.body).toEqual({
            kind: WebDavConnectionKind.NEXTCLOUD,
            url: 'https://cloud.example.com/remote.php/dav/',
            username: 'ada',
            password: WEB_DAV_PASSWORD,
            calendarPath: CALENDAR_PATH
        });
        await waitForClosed(fixture);
        expect(getSummary(root)).toBe(
            'Server Nextcloud URL of the folder https://cloud.example.com/remote.php/dav/ Username ada Path of the calendar calendars/ada/personal'
        );
        expect(getStatus(root)).toBe('The connection was saved.');
        expect(document.activeElement?.textContent.trim()).toBe('Test');
        expect(errors).toEqual([]);
    });

    test('shows at the path of the calendar that the server has none there, and keeps the dialog', async () => {
        const [fixture, root] = await render();
        await click(fixture, root, 'Connect a calendar');
        const dialog: HTMLDialogElement = await waitForForm(fixture);
        WebDavTestingUtilities.choose(dialog, 'kind', 'WebDAV server');
        await type(fixture, dialog, 'url', 'https://cloud.example.com/remote.php/dav/');
        await type(fixture, dialog, 'username', 'ada');
        await typePassword(fixture, dialog, WEB_DAV_PASSWORD);
        await type(fixture, dialog, 'calendarPath', 'calendars/ada/missing');
        await save(fixture, dialog);

        expect(FormTestingUtilities.findInput(dialog, 'calendarPath')?.validationMessage)
            .toBe('The calendarPath needs to be a calendar on the server, and the server has nothing at calendars/ada/missing.');
        expect(findDialog()).toBe(dialog);
        expect(backend.getConnection()).toBeUndefined();
        expect(errors).toEqual([]);
    });

    test('says since when and why a connection is paused, and resumes it with a test that passes', async () => {
        const [fixture, root] = await render({ connection: PAUSED_CALENDAR_CONNECTION });
        const callout: string = WebDavTestingUtilities.getText(root.querySelector('ui-callout'));
        expect(callout).toContain('Paused since Dec 14, 2026');
        expect(callout).toContain('Nothing is written into your calendar.');
        expect(callout).toContain('The calendar wasn\'t found on the server. Test or change the connection to resume it.');

        await click(fixture, root, 'Test');

        expect(backend.requests.at(-1)?.url).toBe('/api/me/calendar-connection/test');
        expect(root.querySelector('ui-callout')).toBeNull();
        expect(getStatus(root)).toBe('The connection works.');
        expect(backend.getConnection()?.pausedAt).toBeNull();
    });

    test('shows what a test that fails found, and keeps the connection paused', async () => {
        const [fixture, root] = await render({ connection: PAUSED_CALENDAR_CONNECTION, calendarPaths: [] });

        await click(fixture, root, 'Test');

        expect(WebDavTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe(
            'Error The connection doesn\'t work The calendarPath needs to be a calendar on the server, and the server has nothing at calendars/ada/personal.'
        );
        expect(backend.getConnection()?.pausedAt).toBe(PAUSED_CALENDAR_CONNECTION.pausedAt);
        expect(errors).toEqual([]);
    });

    test('changes the connection in a dialog, sending only what changed and keeping the password while it stays empty', async () => {
        const [fixture, root] = await render({ connection: CALENDAR_CONNECTION, calendarPaths: [CALENDAR_PATH, 'calendars/ada/work'] });
        await click(fixture, root, 'Change');
        const dialog: HTMLDialogElement = await waitForForm(fixture);
        expect(FormTestingUtilities.getText(dialog, 'h2')).toBe('Change the connection');
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Password')?.value).toBe('');

        await type(fixture, dialog, 'calendarPath', 'calendars/ada/work');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'PATCH')?.body).toEqual({ calendarPath: 'calendars/ada/work' });
        await waitForClosed(fixture);
        expect(getSummary(root)).toContain('Path of the calendar calendars/ada/work');
    });

    test('removes the connection after a question, and offers to connect one again', async () => {
        const [fixture, root] = await render({ connection: CALENDAR_CONNECTION });
        await click(fixture, root, 'Remove');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Remove the connection to your calendar?');
        });
        expect(findDialog()?.textContent).toContain('What was written stays in it.');

        FormTestingUtilities.click(findDialog() ?? document, 'Remove');
        await waitForClosed(fixture);

        expect(backend.getConnection()).toBeUndefined();
        expect(root.querySelector('dl')).toBeNull();
        expect(getStatus(root)).toBe('The connection was removed.');
        expect(document.activeElement?.textContent.trim()).toBe('Connect a calendar');
    });

    test('says when the connection couldn\'t be loaded', async () => {
        const [, root] = await render({ unavailable: true });

        expect(WebDavTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('Your calendar connection couldn\'t be loaded.');
        expect(root.querySelector('ui-empty-state')).toBeNull();
    });
});