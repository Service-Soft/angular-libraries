import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';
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
    TestBed.configureTestingModule({ providers: WebDavTestingUtilities.getProviders(backend) });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await WebDavTestingUtilities.render(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findRows(root: HTMLElement): HTMLLIElement[] {
    return [...root.querySelectorAll('li')];
}

function findRow(root: HTMLElement, name: string): HTMLLIElement {
    const row: HTMLLIElement | undefined = findRows(root).find(candidate => WebDavTestingUtilities.getText(candidate.querySelector('ui-heading')) === name);
    if (row == undefined) {
        throw new Error(`There is no connection "${name}".`);
    }
    return row;
}

function getStatus(root: HTMLElement): string {
    return WebDavTestingUtilities.getText(root.querySelector('p[role="status"]'));
}

describe('WebDavConnectionsComponent', () => {
    beforeEach(() => {
        document.body.replaceChildren();
    });

    test('lists the connections by name with their server, the url of their folder and their username, and nothing that changes them without canManage', async () => {
        const [, root] = await render(false);

        expect(WebDavTestingUtilities.getText(root.querySelector('h2'))).toBe('WebDAV connections');
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row))).toEqual([
            'Nextcloud Server Nextcloud URL of the folder https://cloud.example.com/remote.php/dav/ Username agency',
            'Office server Server WebDAV server URL of the folder https://office.example.com/dav/ Username ada'
        ]);
        expect(root.querySelectorAll('h3')).toHaveLength(2);
        expect(root.querySelectorAll('button')).toHaveLength(0);
    });

    test('adds a connection once the api reached its folder, says so and gives the focus back', async () => {
        const [fixture, root] = await render();
        const addButton: HTMLButtonElement = WebDavTestingUtilities.findButton(root, 'Add a connection');

        addButton.click();
        await WebDavTestingUtilities.render(fixture);
        expect(addButton.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement?.getAttribute('name')).toBe('name');
        FormTestingUtilities.type(root, 'name', ' Archive ');
        WebDavTestingUtilities.choose(root, 'kind', 'WebDAV server');
        FormTestingUtilities.type(root, 'url', 'https://archive.example.com/dav/');
        FormTestingUtilities.type(root, 'username', 'ada');
        FormTestingUtilities.type(root, 'password', WEB_DAV_PASSWORD);
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(root, 'Save').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.body).toEqual({
            name: 'Archive',
            kind: WebDavConnectionKind.WEB_DAV,
            url: 'https://archive.example.com/dav/',
            username: 'ada',
            password: WEB_DAV_PASSWORD
        });
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('ui-heading')))).toEqual(['Archive', 'Nextcloud', 'Office server']);
        expect(getStatus(root)).toBe('The connection Archive was added.');
        expect(root.querySelector('form')).toBeNull();
        expect(addButton.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(addButton);
    });

    test('asks for the server of a connection, which nothing is chosen for, and says where the url of a Nextcloud is', async () => {
        const [fixture, root] = await render();
        WebDavTestingUtilities.findButton(root, 'Add a connection').click();
        await WebDavTestingUtilities.render(fixture);
        const select: HTMLSelectElement | null = root.querySelector('select[name="kind"]');

        expect(select?.required).toBe(true);
        expect(select?.value).toBe('');
        expect(WebDavTestingUtilities.getText(root.querySelector('ui-input-select'))).toContain('A Nextcloud also finds files somebody moved, and shares folders by link');
        expect(WebDavTestingUtilities.getText(root.querySelector('ui-input-string[name="url"]'))).toContain('Every path is relative to it');
        WebDavTestingUtilities.choose(root, 'kind', 'Nextcloud');
        await WebDavTestingUtilities.render(fixture);
        expect(WebDavTestingUtilities.getText(root.querySelector('ui-input-string[name="url"]'))).toContain('Below /remote.php/dav/ of the Nextcloud');
    });

    test('shows why the api refused the url of a Nextcloud in the form', async () => {
        const [fixture, root] = await render();
        WebDavTestingUtilities.findButton(root, 'Add a connection').click();
        await WebDavTestingUtilities.render(fixture);

        FormTestingUtilities.type(root, 'name', 'Cloud');
        WebDavTestingUtilities.choose(root, 'kind', 'Nextcloud');
        FormTestingUtilities.type(root, 'url', 'https://cloud.example.com/remote.php/webdav/');
        FormTestingUtilities.type(root, 'username', 'ada');
        FormTestingUtilities.type(root, 'password', WEB_DAV_PASSWORD);
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(root, 'Save').click();
        await WebDavTestingUtilities.render(fixture);

        expect(WebDavTestingUtilities.getText(root.querySelector('form [role="alert"] p'))).toBe(
            'The url of a Nextcloud connection needs to be below /remote.php/dav/ of the server, such as https://cloud.example.com/remote.php/dav/.'
        );
        expect(backend.getConnections()).toHaveLength(2);
    });

    test('shows why the api refused the test of a connection in the form, which stays as it was', async () => {
        const [fixture, root] = await render();
        WebDavTestingUtilities.findButton(root, 'Add a connection').click();
        await WebDavTestingUtilities.render(fixture);

        FormTestingUtilities.type(root, 'name', 'Archive');
        WebDavTestingUtilities.choose(root, 'kind', 'WebDAV server');
        FormTestingUtilities.type(root, 'url', 'https://archive.example.com/dav/');
        FormTestingUtilities.type(root, 'username', 'ada');
        FormTestingUtilities.type(root, 'password', 'wrong');
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(root, 'Save').click();
        await WebDavTestingUtilities.render(fixture);

        expect(WebDavTestingUtilities.getText(root.querySelector('form [role="alert"] p'))).toBe('The WebDAV server refused the username or the password.');
        expect(FormTestingUtilities.findInput(root, 'name')?.value).toBe('Archive');
        expect(FormTestingUtilities.findInput(root, 'password')?.value).toBe('wrong');
        expect(getStatus(root)).toBe('');
        expect(backend.getConnections()).toHaveLength(2);
    });

    test('changes the name, url and username of a connection, and sends only what changed', async () => {
        const [fixture, root] = await render();
        const editButton: HTMLButtonElement = WebDavTestingUtilities.findButton(findRow(root, 'Office server'), 'Edit');

        editButton.click();
        await WebDavTestingUtilities.render(fixture);
        expect(FormTestingUtilities.findInput(root, 'name')?.value).toBe('Office server');
        expect(FormTestingUtilities.findInput(root, 'url')?.value).toBe('https://office.example.com/dav/');
        expect(FormTestingUtilities.findInput(root, 'username')?.value).toBe('ada');
        // the password is changed in a form of its own
        expect(FormTestingUtilities.findInput(root, 'password')).toBeNull();
        FormTestingUtilities.type(root, 'name', 'Archive');
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(root, 'Save').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.method).toBe('PATCH');
        expect(backend.requests.at(-1)?.body).toEqual({ name: 'Archive' });
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('ui-heading')))).toEqual(['Archive', 'Nextcloud']);
        expect(getStatus(root)).toBe('The connection Archive was saved.');
        expect(document.activeElement).toBe(editButton);
    });

    test('changes the server of a connection, which the api tests again', async () => {
        const [fixture, root] = await render();

        WebDavTestingUtilities.findButton(findRow(root, 'Office server'), 'Edit').click();
        await WebDavTestingUtilities.render(fixture);
        expect(root.querySelector<HTMLSelectElement>('select[name="kind"]')?.selectedOptions[0]?.textContent.trim()).toBe('WebDAV server');
        WebDavTestingUtilities.choose(root, 'kind', 'Nextcloud');
        FormTestingUtilities.type(root, 'url', 'https://office.example.com/remote.php/dav/');
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(root, 'Save').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.body).toEqual({ kind: WebDavConnectionKind.NEXTCLOUD, url: 'https://office.example.com/remote.php/dav/' });
        expect(WebDavTestingUtilities.getText(findRow(root, 'Office server'))).toContain('Server Nextcloud');
    });

    test('sets a new password in a form of its own, which never shows the one it has', async () => {
        const [fixture, root] = await render();

        WebDavTestingUtilities.findButton(findRow(root, 'Nextcloud'), 'Change the password').click();
        await WebDavTestingUtilities.render(fixture);
        expect(root.querySelectorAll('form input:not([type="password"])')).toHaveLength(0);
        expect(FormTestingUtilities.findInput(root, 'password')?.value).toBe('');
        FormTestingUtilities.type(root, 'password', WEB_DAV_PASSWORD);
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(root, 'Save').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.body).toEqual({ password: WEB_DAV_PASSWORD });
        expect(getStatus(root)).toBe('The password of Nextcloud was changed.');
        expect(root.querySelector('form')).toBeNull();
    });

    test('deletes a connection after asking', async () => {
        const [fixture, root] = await render();

        WebDavTestingUtilities.findButton(findRow(root, 'Office server'), 'Delete').click();
        await WebDavTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        expect(WebDavTestingUtilities.getText(dialog)).toContain('Delete the connection Office server?');
        expect(WebDavTestingUtilities.getText(dialog)).toContain('What was written through it stays on the server, like the events in its calendars.');
        WebDavTestingUtilities.findButton(dialog ?? document, 'Delete').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.method).toBe('DELETE');
        expect(findRows(root).map(row => WebDavTestingUtilities.getText(row.querySelector('ui-heading')))).toEqual(['Nextcloud']);
        expect(getStatus(root)).toBe('The connection Office server was deleted.');
        expect(document.activeElement).toBe(WebDavTestingUtilities.findButton(root, 'Add a connection'));
    });

    test('deletes nothing when the question is cancelled', async () => {
        const [fixture, root] = await render();

        WebDavTestingUtilities.findButton(findRow(root, 'Office server'), 'Delete').click();
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(document.querySelector('dialog[open]') ?? document, 'Cancel').click();
        await WebDavTestingUtilities.render(fixture);

        expect(backend.requests.map(request => request.method)).toEqual(['GET']);
        expect(findRows(root)).toHaveLength(2);
    });

    test('shows every use the api names when it refuses deleting a connection that is used', async () => {
        const [fixture, root] = await render();

        WebDavTestingUtilities.findButton(findRow(root, 'Nextcloud'), 'Delete').click();
        await WebDavTestingUtilities.render(fixture);
        WebDavTestingUtilities.findButton(document.querySelector('dialog[open]') ?? document, 'Delete').click();
        await WebDavTestingUtilities.render(fixture);

        expect([...root.querySelectorAll('[role="alert"] p')].map(paragraph => WebDavTestingUtilities.getText(paragraph))).toEqual([
            'The WebDAV connection "Nextcloud" is in use, and can be deleted once nothing uses it.',
            ...NEXTCLOUD_USAGES
        ]);
        expect(findRows(root)).toHaveLength(2);
    });

    test('says when there are no connections', async () => {
        const [, root] = await render(true, { connections: [] });

        expect(WebDavTestingUtilities.getText(root.querySelector('ngx-web-dav-connections'))).toContain('There are no connections yet.');
        expect(root.querySelector('ul')).toBeNull();
    });

    test('says when the connections couldn\'t be loaded', async () => {
        const [, root] = await render(true, { unavailable: true });

        expect(WebDavTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('The connections couldn\'t be loaded.');
        expect(WebDavTestingUtilities.getText(root)).not.toContain('There are no connections yet.');
    });
});
