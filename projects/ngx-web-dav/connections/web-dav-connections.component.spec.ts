import { provideHttpClient } from '@angular/common/http';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { WebDavConnectionKind } from 'zibri-contract';

import { FakeWebDavConnectionsBackendOptions } from '../fixtures/fake-web-dav-connections-backend-options.model';
import { FakeWebDavConnectionsBackend } from '../fixtures/fake-web-dav-connections-backend.model';
import { WebDavTestingUtilities } from '../fixtures/web-dav-testing.utilities';
import { NEXTCLOUD_USAGES, WEB_DAV_IDS, WEB_DAV_PASSWORD } from '../fixtures/web-dav.fixtures';
import { WebDavConnectionsComponent } from './web-dav-connections.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-web-dav-connections [canManage]="canManage()" />',
    imports: [WebDavConnectionsComponent]
})
class HostComponent {
    readonly canManage: WritableSignal<boolean> = signal(true);
}

let backend: FakeWebDavConnectionsBackend;

const errors: unknown[] = [];

/**
 * Renders the connections against a fake backend.
 * @param canManage - Whether the user manages the connections.
 * @param options - How the backend answers, by default a server that accepts only WEB_DAV_PASSWORD, and a Nextcloud
 * that is used.
 * @returns The fixture and its element.
 */
async function render(
    canManage: boolean = true,
    options: FakeWebDavConnectionsBackendOptions = { password: WEB_DAV_PASSWORD, usages: { [WEB_DAV_IDS.nextcloud]: NEXTCLOUD_USAGES } }
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeWebDavConnectionsBackend(options);
    TestBed.configureTestingModule({
        providers: [...WebDavTestingUtilities.getProviders(backend), ErrorHandlerTestingUtilities.provideErrorList(errors)]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settle(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the fake backend answers at once, but the table, its dialogs and the options of the server load in steps
async function settle(fixture: ComponentFixture<HostComponent>): Promise<void> {
    for (let step: number = 0; step < 3; step++) {
        await WebDavTestingUtilities.render(fixture);
    }
}

function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => WebDavTestingUtilities.getText(row));
}

// the dialog service renders the dialogs into the body.
function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

// waits for the dialog of a connection, once the servers to choose from loaded.
async function waitForForm(fixture: ComponentFixture<HostComponent>): Promise<HTMLDialogElement> {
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

async function openRow(fixture: ComponentFixture<HostComponent>, root: HTMLElement, name: string): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root.querySelector('tbody') ?? root, name).click();
    return await waitForForm(fixture);
}

async function type(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement, name: string, value: string): Promise<void> {
    FormTestingUtilities.type(dialog, name, value);
    await settle(fixture);
}

// the field of a password has no name, so a draft of the form never keeps it
async function typePassword(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement, value: string): Promise<void> {
    const input: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(dialog, 'Password');
    if (input == undefined) {
        throw new Error('There is no password.');
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle(fixture);
}

function getHint(dialog: HTMLDialogElement, name: string): string {
    const input: HTMLInputElement | null = FormTestingUtilities.findInput(dialog, name);
    return WebDavTestingUtilities.getText(document.getElementById(input?.getAttribute('aria-describedby')?.split(' ')[0] ?? ''));
}

async function save(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement): Promise<void> {
    FormTestingUtilities.click(dialog, 'Save');
    await settle(fixture);
}

async function waitForClosed(): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect(findDialog()).toBeUndefined();
    });
}

describe('WebDavConnectionsComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        errors.length = 0;
        document.body.replaceChildren();
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
    });

    test('lists the connections by name with their server, the url of their folder and their username, and nothing that changes them without canManage', async () => {
        const [, root] = await render(false);

        expect(WebDavTestingUtilities.getText(root.querySelector('ui-table caption, ui-table-label-row'))).toContain('WebDAV connections');
        expect(getRows(root)).toEqual([
            'Name Nextcloud Server Nextcloud URL of the folder https://cloud.example.com/remote.php/dav/ Username agency',
            'Name Office server Server WebDAV server URL of the folder https://office.example.com/dav/ Username ada'
        ]);
        expect(() => DomTestingUtilities.findButton(root, 'Add a connection')).toThrow();
        expect(root.querySelector('button[aria-label^="Delete"]')).toBeNull();
    });

    test('adds a connection in a dialog once the api reached its folder, asking for its server, and says where the url of a Nextcloud is', async () => {
        const [fixture, root] = await render();
        DomTestingUtilities.findButton(root, 'Add a connection').click();
        const dialog: HTMLDialogElement = await waitForForm(fixture);
        expect(FormTestingUtilities.getText(dialog, 'h2')).toBe('Add a connection');
        const kind: HTMLSelectElement | null = dialog.querySelector('select[name="kind"]');
        expect(kind?.required).toBe(true);
        expect(kind?.value).toBe('');
        expect(getHint(dialog, 'url')).toBe('Every path is relative to it, like https://cloud.example.com/remote.php/dav/');

        await type(fixture, dialog, 'name', 'Archive');
        await type(fixture, dialog, 'username', 'ada');
        WebDavTestingUtilities.choose(dialog, 'kind', 'Nextcloud');
        await settle(fixture);
        expect(getHint(dialog, 'url')).toBe('Below /remote.php/dav/ of the Nextcloud, like https://cloud.example.com/remote.php/dav/files/ada/');
        await type(fixture, dialog, 'url', 'https://archive.example.com/remote.php/dav/files/ada/');
        await typePassword(fixture, dialog, WEB_DAV_PASSWORD);
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'POST')?.body).toEqual({
            name: 'Archive',
            kind: WebDavConnectionKind.NEXTCLOUD,
            url: 'https://archive.example.com/remote.php/dav/files/ada/',
            username: 'ada',
            password: WEB_DAV_PASSWORD
        });
        await waitForClosed();
        await settle(fixture);
        expect(getRows(root).map(row => row.split(' Server ')[0])).toEqual(['Name Archive', 'Name Nextcloud', 'Name Office server']);
    });

    test('shows at its field why the api refused the test of a connection, and keeps the dialog as it was', async () => {
        const [fixture, root] = await render();
        DomTestingUtilities.findButton(root, 'Add a connection').click();
        const dialog: HTMLDialogElement = await waitForForm(fixture);

        await type(fixture, dialog, 'name', 'Archive');
        await type(fixture, dialog, 'username', 'ada');
        WebDavTestingUtilities.choose(dialog, 'kind', 'WebDAV server');
        await type(fixture, dialog, 'url', 'https://archive.example.com/dav/');
        await typePassword(fixture, dialog, 'wrong');
        await save(fixture, dialog);

        const password: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(dialog, 'Password');
        expect(password?.validationMessage).toBe('The WebDAV server refused the username or the password.');
        expect(password?.value).toBe('wrong');
        expect(FormTestingUtilities.findInput(dialog, 'name')?.value).toBe('Archive');
        expect(findDialog()).toBe(dialog);
        expect(backend.getConnections()).toHaveLength(2);
        expect(errors).toEqual([]);
    });

    test('changes a connection in the dialog of its row, sends only what changed, and keeps its password while it stays empty', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openRow(fixture, root, 'Office server');
        expect(FormTestingUtilities.getText(dialog, 'h2')).toBe('Office server');
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Password')?.value).toBe('');

        await type(fixture, dialog, 'name', 'Shared drive');
        await type(fixture, dialog, 'url', 'https://office.example.com/dav/shared/');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'PATCH')?.body).toEqual({
            name: 'Shared drive',
            url: 'https://office.example.com/dav/shared/'
        });
        expect(backend.getPassword(WEB_DAV_IDS.officeServer)).toBe(WEB_DAV_PASSWORD);
        await waitForClosed();
        await settle(fixture);
        expect(getRows(root).at(-1)).toContain('Shared drive');
    });

    test('sets a new password in the dialog of a connection, which the api tests', async () => {
        const [fixture, root] = await render(true, {});
        const dialog: HTMLDialogElement = await openRow(fixture, root, 'Nextcloud');

        await typePassword(fixture, dialog, 'new-app-password');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'PATCH')?.body).toEqual({ password: 'new-app-password' });
        expect(backend.getPassword(WEB_DAV_IDS.nextcloud)).toBe('new-app-password');
        await waitForClosed();
    });

    test('deletes a connection from its dialog after asking by its name', async () => {
        const [fixture, root] = await render();
        // its row has the icon that deletes it as well
        expect(root.querySelector('tbody button[aria-label="Delete Office server"]')).not.toBeNull();
        FormTestingUtilities.click(await openRow(fixture, root, 'Office server'), 'Delete');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Delete the connection Office server?');
        });
        expect(findDialog()?.textContent).toContain('The connection and its password are deleted for good.');

        FormTestingUtilities.click(findDialog() ?? document, 'Delete');
        await settle(fixture);
        await waitForClosed();
        await settle(fixture);
        expect(backend.getConnections().map(connection => connection.name)).toEqual(['Nextcloud']);
        expect(getRows(root)).toHaveLength(1);
    });

    test('deletes the selected connections from the menu above the table after one question', async () => {
        onTestFinished(PopoverTestingUtilities.addPopovers());
        const [fixture, root] = await render();
        const row: Element | undefined = [...root.querySelectorAll('tbody tr')].find(candidate => candidate.textContent.includes('Office server'));
        row?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        await settle(fixture);

        [...root.querySelectorAll<HTMLButtonElement>('ngx-entity-bulk-actions ui-menu-item button')]
            .find(button => button.textContent.trim() === 'Delete')
            ?.click();
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Delete the selected entries?');
        });
        FormTestingUtilities.click(findDialog() ?? document, 'Delete');
        await settle(fixture);
        await waitForClosed();
        await settle(fixture);
        expect(backend.getConnections().map(connection => connection.name)).toEqual(['Nextcloud']);
        expect(getRows(root)).toHaveLength(1);
    });

    test('hands every use the api names to the ErrorHandler when it refuses deleting a connection that is used', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(await openRow(fixture, root, 'Nextcloud'), 'Delete');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.getText(findDialog() ?? document, 'h2')).toBe('Delete the connection Nextcloud?');
        });

        FormTestingUtilities.click(findDialog() ?? document, 'Delete');
        await settle(fixture);

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(backend.getConnections()).toHaveLength(2);
    });

    test('lists and adds connections with the config of its route, where the app has none', async () => {
        const baseUrl: string = '/api/section/web-dav-connections';
        backend = new FakeWebDavConnectionsBackend({ baseUrl });
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                backend.provide(),
                provideRouter([
                    {
                        path: 'section',
                        providers: [
                            provideWebDavConfig({
                                baseUrl,
                                canManage: true,
                                labels: { connections: { kinds: { [WebDavConnectionKind.WEB_DAV]: 'Office server', [WebDavConnectionKind.NEXTCLOUD]: 'Our cloud' } } }
                            })
                        ],
                        component: WebDavConnectionsComponent
                    }
                ])
            ]
        });
        const harness: RouterTestingHarness = await RouterTestingHarness.create();
        document.body.append(harness.fixture.nativeElement as HTMLElement);
        await harness.navigateByUrl('/section');
        const root: HTMLElement = harness.fixture.nativeElement as HTMLElement;
        await vi.waitFor(() => {
            TestBed.tick();
            expect(getRows(root)).toHaveLength(2);
        });

        DomTestingUtilities.findButton(root, 'Add a connection').click();
        // the servers to choose from are the texts of the config of the route, in the form of the dialog
        await vi.waitFor(() => {
            TestBed.tick();
            const options: string[] = [...findDialog()?.querySelectorAll('select[name="kind"] option') ?? []]
                .map(option => option.textContent?.trim() ?? '');
            expect(options).toEqual(expect.arrayContaining(['Office server', 'Our cloud']));
        });
    });

    test('says when there are no connections', async () => {
        const [, root] = await render(true, { connections: [] });

        expect(WebDavTestingUtilities.getText(root.querySelector('ui-empty-state'))).toContain('There are no connections yet.');
    });
});