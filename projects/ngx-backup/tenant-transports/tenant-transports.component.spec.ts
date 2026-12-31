// the DialogService renders the dialogs into the body, so the tests find them there.
import { HttpErrorResponse, HttpRequest, provideHttpClient } from '@angular/common/http';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideBackupConfig } from '@service-soft/ngx-backup/api';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';

import { FakeWebDavConnectionsBackend } from '../../ngx-web-dav/fixtures/fake-web-dav-connections-backend.model';
import { OFFICE_SERVER_CONNECTION, WEB_DAV_IDS } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { BackupTestingUtilities } from '../fixtures/backup-testing.utilities';
import { ARCHIVE_TRANSPORT, BACKUP_TRANSPORT_IDS, BACKUP_TRANSPORT_SECRET, BUCKET_BACKUPS, TAPE_TRANSPORT } from '../fixtures/backup.fixtures';
import { FakeBackupTransportsBackendOptions } from '../fixtures/fake-backup-transports-backend-options.model';
import { FakeBackupTransportsBackend } from '../fixtures/fake-backup-transports-backend.model';
import { TenantTransportsComponent } from './tenant-transports.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-backup-tenant-transports [canManage]="canManage()" />',
    imports: [TenantTransportsComponent]
})
class HostComponent {
    readonly canManage: WritableSignal<boolean> = signal(true);
}

// the rows of the fixtures, by name
const ROWS: string[] = [
    'Archive server SFTP server backup@archive.example.com:2222/srv/backups/agency',
    'Nextcloud Folder of a Nextcloud Nextcloud › Backups',
    'Office bucket S3 bucket s3.eu-central-1.amazonaws.com/agency-backups/nightly',
    'Office server Folder of a WebDAV server Office server'
];

let backend: FakeBackupTransportsBackend;

/**
 * Renders the storage of the backups against a fake backend, once its rows loaded.
 * @param canManage - Whether the user manages the storage.
 * @param options - How the backend answers, by default a storage that accepts only BACKUP_TRANSPORT_SECRET, and a bucket
 * that backups are stored on.
 * @param webDav - The WebDAV connections of the tenant, those of the fixtures by default.
 * @param errors - The list the errors the app reports are added to.
 * @returns The fixture and its element.
 */
async function render(
    canManage: boolean = true,
    options: FakeBackupTransportsBackendOptions = { secret: BACKUP_TRANSPORT_SECRET, backups: { [BACKUP_TRANSPORT_IDS.bucket]: BUCKET_BACKUPS } },
    webDav?: FakeWebDavConnectionsBackend,
    errors: unknown[] = []
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeBackupTransportsBackend(options);
    TestBed.configureTestingModule({
        providers: [...BackupTestingUtilities.getProviders(backend, {}, webDav), ErrorHandlerTestingUtilities.provideErrorList(errors)]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await BackupTestingUtilities.render(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the texts of the cells of each row, a space between two cells, without the header each cell repeats for small screens
function findRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td > :not([aria-hidden])')]
        .map(cell => BackupTestingUtilities.getText(cell))
        .filter(text => text !== '')
        .join(' '));
}

// the dialog on top, a question above the dialog of a storage
function findDialog(): HTMLDialogElement {
    const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
    if (dialog == undefined) {
        throw new Error('No dialog is open.');
    }
    return dialog;
}

async function waitForDialog(heading: string): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe(heading);
        return findDialog();
    });
}

// a password field has no name, so a draft of the form never keeps it: it is found by its label
function findPassword(dialog: HTMLDialogElement, label: string): HTMLInputElement | undefined {
    return FormTestingUtilities.findLabelledInput(dialog, label);
}

function typePassword(dialog: HTMLDialogElement, label: string, value: string): void {
    const input: HTMLInputElement | undefined = findPassword(dialog, label);
    if (input == undefined) {
        throw new Error(`There is no password "${label}".`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
}

// waits for a field the form loads, like the one of the kind or the fields of a shape
async function waitForField(dialog: HTMLDialogElement, name: string): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect(dialog.querySelector(`[name="${name}"]`)).not.toBeNull();
    });
}

// the options to choose, once the select loaded them, without the empty one of the native select while nothing is chosen
async function findOptions(dialog: HTMLDialogElement, name: string, count: number): Promise<string[]> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const options: string[] = [...dialog.querySelector<HTMLSelectElement>(`select[name="${name}"]`)?.options ?? []]
            .map(option => option.textContent.trim())
            .filter(text => text !== '');
        expect(options).toHaveLength(count);
        return options;
    });
}

async function choose(dialog: HTMLDialogElement, name: string, text: string): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        BackupTestingUtilities.choose(dialog, name, text);
    });
    TestBed.tick();
}

async function openAdd(root: HTMLElement, kind: string, firstField: string): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root, 'Add storage').click();
    const dialog: HTMLDialogElement = await waitForDialog('Add storage');
    await choose(dialog, 'kind', kind);
    await waitForField(dialog, firstField);
    return dialog;
}

// opens the dialog of a storage by the button of its name
async function open(root: HTMLElement, name: string): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root.querySelector('tbody') ?? root, name).click();
    const dialog: HTMLDialogElement = await waitForDialog(name);
    await waitForField(dialog, 'name');
    return dialog;
}

// saves once the form saw the change, which enables its button, and waits for what the backend answered
async function save(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement): Promise<void> {
    const button: HTMLButtonElement = await vi.waitFor(() => {
        TestBed.tick();
        const saveButton: HTMLButtonElement = DomTestingUtilities.findButton(dialog, 'Save');
        expect(saveButton.disabled).toBe(false);
        return saveButton;
    });
    button.click();
    await BackupTestingUtilities.render(fixture);
}

async function waitForClosed(dialog: HTMLDialogElement): Promise<void> {
    await vi.waitFor(() => {
        TestBed.tick();
        expect(dialog.open).toBe(false);
    });
}

async function addChip(fixture: ComponentFixture<HostComponent>, root: ParentNode, name: string, text: string): Promise<void> {
    const input: HTMLInputElement | null = FormTestingUtilities.findInput(root, name);
    if (input == undefined) {
        throw new Error(`There is no input named "${name}".`);
    }
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await fixture.whenStable();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await fixture.whenStable();
}

// the message of the api the ErrorHandler got, the first paragraph of its body
function findMessage(errors: unknown[]): unknown {
    const error: unknown = errors.at(-1);
    return error instanceof HttpErrorResponse ? (error.error as { message?: unknown } | null)?.message : undefined;
}

describe('TenantTransportsComponent', () => {
    beforeEach(() => {
        document.body.replaceChildren();
        onTestFinished(DialogTestingUtilities.addModalDialogs());
        // the options of the selects open as a popover
        onTestFinished(PopoverTestingUtilities.addPopovers());
        onTestFinished(ResizeObserverTestingUtilities.addResizeObservers());
    });

    test('lists the storage by name with its kind and where it keeps the backups, and nothing that changes it without canManage', async () => {
        const [, root] = await render(false);

        expect(BackupTestingUtilities.getText(root.querySelector('h2'))).toBe('Storage of the backups');
        expect(BackupTestingUtilities.getText(root.querySelector('thead'))).toBe('Name Kind Location');
        expect(findRows(root)).toEqual(ROWS);
        expect(DomTestingUtilities.findButtons(root, 'Add storage')).toHaveLength(0);
        expect(root.querySelector('button[aria-label^="Delete"]')).toBeNull();
        // the kinds are only for the form adding storage
        expect(backend.requests.map(request => request.url)).toEqual(['/api/backup-transports']);

        // its dialog shows its settings, never a secret
        const dialog: HTMLDialogElement = await open(root, 'Office bucket');
        await waitForField(dialog, 'bucket');
        expect(FormTestingUtilities.findInput(dialog, 'bucket')?.value).toBe('agency-backups');
        expect(FormTestingUtilities.findInput(dialog, 'bucket')?.readOnly).toBe(true);
        expect(findPassword(dialog, 'Secret access key')?.value ?? '').toBe('');
        expect(DomTestingUtilities.findButtons(dialog, 'Save')).toHaveLength(0);
    });

    test('shows a kind of the app it doesn\'t know by its name, with its settings as they are, and only its name to change', async () => {
        const [fixture, root] = await render(true, { transports: [TAPE_TRANSPORT] });

        expect(findRows(root)).toEqual(['Tape library tape LTO-9 in the basement, [4,5]']);
        const dialog: HTMLDialogElement = await open(root, 'Tape library');
        expect([...dialog.querySelectorAll('input, select, textarea')].map(input => input.getAttribute('name')).filter(name => name != undefined)).toEqual(['name']);
        expect(BackupTestingUtilities.getText(dialog)).toContain('What the storage is called, like Office bucket');
        FormTestingUtilities.type(dialog, 'name', 'Tapes');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'PATCH')?.body).toEqual({ name: 'Tapes' });
        await vi.waitFor(() => expect(findRows(root)).toEqual(['Tapes tape LTO-9 in the basement, [4,5]']));
    });

    test('adds a bucket once the api wrote to it', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openAdd(root, 'S3 bucket', 'endpoint');
        FormTestingUtilities.type(dialog, 'name', ' Second bucket ');
        FormTestingUtilities.type(dialog, 'endpoint', 'https://s3.eu-west-1.amazonaws.com');
        FormTestingUtilities.type(dialog, 'bucket', 'agency-copies');
        FormTestingUtilities.type(dialog, 'region', 'eu-west-1');
        FormTestingUtilities.type(dialog, 'accessKeyId', 'AKIAI44QH8DHBEXAMPLE');
        typePassword(dialog, 'Secret access key', BACKUP_TRANSPORT_SECRET);
        expect(findPassword(dialog, 'Secret access key')?.type).toBe('password');
        expect(BackupTestingUtilities.getText(dialog)).toContain('It is stored and never shown again.');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'POST')?.body).toEqual({
            name: 'Second bucket',
            kind: 's3',
            settings: {
                endpoint: 'https://s3.eu-west-1.amazonaws.com',
                bucket: 'agency-copies',
                region: 'eu-west-1',
                accessKeyId: 'AKIAI44QH8DHBEXAMPLE',
                // eslint-disable-next-line unicorn/no-null -- the api clears the folder of a bucket with null
                prefix: null,
                addressingStyle: 'virtual-hosted'
            },
            secret: { secretAccessKey: BACKUP_TRANSPORT_SECRET }
        });
        await waitForClosed(dialog);
        await vi.waitFor(() => expect(findRows(root)).toContain('Second bucket S3 bucket s3.eu-west-1.amazonaws.com/agency-copies'));
    });

    test('hands why the api refused the test of a storage to the error handler, and keeps its dialog as it was', async () => {
        const errors: unknown[] = [];
        const [fixture, root] = await render(undefined, undefined, undefined, errors);

        const dialog: HTMLDialogElement = await openAdd(root, 'S3 bucket', 'endpoint');
        FormTestingUtilities.type(dialog, 'name', 'Second bucket');
        FormTestingUtilities.type(dialog, 'endpoint', 'https://s3.eu-west-1.amazonaws.com');
        FormTestingUtilities.type(dialog, 'bucket', 'agency-copies');
        FormTestingUtilities.type(dialog, 'region', 'eu-west-1');
        FormTestingUtilities.type(dialog, 'accessKeyId', 'AKIAI44QH8DHBEXAMPLE');
        typePassword(dialog, 'Secret access key', 'wrong');
        await save(fixture, dialog);

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(findMessage(errors)).toBe('The transport Second bucket could not be written to: The storage refused the secret.');
        expect(findDialog()).toBe(dialog);
        expect(FormTestingUtilities.findInput(dialog, 'bucket')?.value).toBe('agency-copies');
        expect(backend.getTransports()).toHaveLength(4);
    });

    test('lists and adds storage with the configs of its route, where the app has none', async () => {
        const backupUrl: string = '/api/section/backup-transports';
        const webDavUrl: string = '/api/section/web-dav-connections';
        backend = new FakeBackupTransportsBackend({ baseUrl: backupUrl, kinds: [{ name: 'sftp' }] });
        const webDav: FakeWebDavConnectionsBackend = new FakeWebDavConnectionsBackend({ baseUrl: webDavUrl });
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                HttpTestingUtilities.provideBackend(request => backend.findAnswer(request) ?? webDav.findAnswer(request)),
                provideRouter([
                    {
                        path: 'section',
                        providers: [provideBackupConfig({ baseUrl: backupUrl, canManage: true }), provideWebDavConfig({ baseUrl: webDavUrl })],
                        component: TenantTransportsComponent
                    }
                ])
            ]
        });
        const harness: RouterTestingHarness = await RouterTestingHarness.create();
        document.body.append(harness.fixture.nativeElement as HTMLElement);
        await harness.navigateByUrl('/section');
        const root: HTMLElement = harness.fixture.nativeElement as HTMLElement;
        // the folders name their connection, which the WebDAV connections of the route have
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findRows(root)).toEqual(ROWS);
        });

        // the kinds to add are what the BackupTransportEntityService of the view loads, in the form of its dialog
        DomTestingUtilities.findButton(root, 'Add storage').click();
        expect(await findOptions(await waitForDialog('Add storage'), 'kind', 1)).toEqual(['SFTP server']);
    });

    test('offers only the kinds the api offers that it knows', async () => {
        const [, root] = await render(true, { kinds: [{ name: 'sftp' }, { name: 'tape' }] });

        DomTestingUtilities.findButton(root, 'Add storage').click();
        const dialog: HTMLDialogElement = await waitForDialog('Add storage');

        expect(await findOptions(dialog, 'kind', 1)).toEqual(['SFTP server']);
    });

    test('has no button adding storage while the api offers no kind it knows', async () => {
        const [, root] = await render(true, { kinds: [{ name: 'tape' }] });

        expect(DomTestingUtilities.findButtons(root, 'Add storage')).toHaveLength(0);
        expect(root.querySelector('button[aria-label^="Delete"]')).not.toBeNull();
    });

    test('adds an SFTP server that logs in with a private key and its passphrase', async () => {
        const [fixture, root] = await render(true, {});

        const dialog: HTMLDialogElement = await openAdd(root, 'SFTP server', 'host');
        FormTestingUtilities.type(dialog, 'name', 'Second archive');
        FormTestingUtilities.type(dialog, 'host', 'second.example.com');
        FormTestingUtilities.type(dialog, 'username', 'backup');
        FormTestingUtilities.type(dialog, 'path', '/srv/backups');
        FormTestingUtilities.type(dialog, 'hostKeyFingerprint', 'SHA256:abc');
        await vi.waitFor(() => expect(findPassword(dialog, 'Password')).toBeDefined());
        expect(await findOptions(dialog, 'login', 2)).toEqual(['A password', 'A private key']);
        await choose(dialog, 'login', 'A private key');
        await waitForField(dialog, 'privateKey');
        expect(findPassword(dialog, 'Password')).toBeUndefined();
        BackupTestingUtilities.typeText(dialog, 'privateKey', '-----BEGIN OPENSSH PRIVATE KEY-----');
        typePassword(dialog, 'Passphrase', 'correct horse');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'POST')?.body).toEqual({
            name: 'Second archive',
            kind: 'sftp',
            // eslint-disable-next-line unicorn/no-null -- the api clears the port of an SFTP server with null
            settings: { host: 'second.example.com', port: null, username: 'backup', hostKeyFingerprint: 'SHA256:abc', path: '/srv/backups' },
            secret: { privateKey: '-----BEGIN OPENSSH PRIVATE KEY-----', passphrase: 'correct horse' }
        });
        await vi.waitFor(() => expect(findRows(root)).toContain('Second archive SFTP server backup@second.example.com/srv/backups'));
    });

    test('adds a folder of a Nextcloud through one of the Nextcloud connections, shared with users and groups', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openAdd(root, 'Folder of a Nextcloud', 'connectionId');
        expect(await findOptions(dialog, 'connectionId', 1)).toEqual(['Nextcloud']);
        FormTestingUtilities.type(dialog, 'name', 'Second Nextcloud');
        await choose(dialog, 'connectionId', 'Nextcloud');
        FormTestingUtilities.type(dialog, 'folder', 'Backups/Copies');
        await addChip(fixture, dialog, 'sharedWithUsers', 'grace');
        await addChip(fixture, dialog, 'sharedWithGroups', 'auditors');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'POST')?.body).toEqual({
            name: 'Second Nextcloud',
            kind: 'nextcloud',
            settings: { connectionId: WEB_DAV_IDS.nextcloud, folder: 'Backups/Copies', sharedWithUsers: ['grace'], sharedWithGroups: ['auditors'] },
            secret: {}
        });
    });

    test('offers the WebDAV connections for a folder of a WebDAV server, whose folder may be the one of the connection', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openAdd(root, 'Folder of a WebDAV server', 'connectionId');
        expect(await findOptions(dialog, 'connectionId', 1)).toEqual(['Office server']);
        expect(FormTestingUtilities.findInput(dialog, 'folder')?.required).toBe(false);
        // a folder of a WebDAV server logs in with the password of its connection
        expect(dialog.querySelector('[type="password"]')).toBeNull();
        FormTestingUtilities.type(dialog, 'name', 'Office copy');
        await choose(dialog, 'connectionId', 'Office server');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'POST')?.body).toEqual({
            name: 'Office copy',
            kind: 'web-dav',
            settings: { connectionId: WEB_DAV_IDS.officeServer, folder: '' },
            secret: {}
        });
    });

    test('says when the tenant has no connection of the server a kind reaches its folder through', async () => {
        const [, root] = await render(true, {}, new FakeWebDavConnectionsBackend({ connections: [OFFICE_SERVER_CONNECTION] }));

        // the list shows a connection it doesn't know by its id
        expect(findRows(root)).toContain(`Nextcloud Folder of a Nextcloud ${WEB_DAV_IDS.nextcloud} › Backups`);
        const dialog: HTMLDialogElement = await openAdd(root, 'Folder of a Nextcloud', 'connectionId');

        expect(await findOptions(dialog, 'connectionId', 0)).toEqual([]);
        expect(BackupTestingUtilities.getText(dialog)).toContain(
            'There is no connection to a server of this kind yet. Add one to the WebDAV connections first.'
        );
    });

    test('changes only the name of a storage, and keeps its secret, which the form never shows', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await open(root, 'Office bucket');
        await waitForField(dialog, 'bucket');
        expect(BackupTestingUtilities.getText(dialog)).toContain('While backups are stored on it, only its name and its secret can change.');
        expect(BackupTestingUtilities.getText(dialog)).toContain('Leave it empty to keep the one it has.');
        // its kind never changes
        expect(dialog.querySelector('[name="kind"]')).toBeNull();
        expect(FormTestingUtilities.findInput(dialog, 'bucket')?.value).toBe('agency-backups');
        expect(FormTestingUtilities.findInput(dialog, 'prefix')?.value).toBe('nightly');
        expect(findPassword(dialog, 'Secret access key')?.value).toBe('');
        expect(findPassword(dialog, 'Secret access key')?.required).toBe(false);
        FormTestingUtilities.type(dialog, 'name', 'Main bucket');
        await save(fixture, dialog);

        const patch: HttpRequest<unknown> | undefined = backend.requests.find(request => request.method === 'PATCH');
        expect(patch?.url).toBe(`/api/backup-transports/${BACKUP_TRANSPORT_IDS.bucket}`);
        expect(patch?.body).toEqual({ name: 'Main bucket' });
        await waitForClosed(dialog);
    });

    test('sets a new secret of a storage backups are stored on, without its settings', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await open(root, 'Office bucket');
        await vi.waitFor(() => expect(findPassword(dialog, 'Secret access key')).toBeDefined());
        typePassword(dialog, 'Secret access key', BACKUP_TRANSPORT_SECRET);
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'PATCH')?.body).toEqual({ secret: { secretAccessKey: BACKUP_TRANSPORT_SECRET } });
        await waitForClosed(dialog);
    });

    test('hands why the api refused changing the settings of a storage backups are stored on to the error handler', async () => {
        const errors: unknown[] = [];
        const [fixture, root] = await render(undefined, undefined, undefined, errors);

        const dialog: HTMLDialogElement = await open(root, 'Office bucket');
        await waitForField(dialog, 'bucket');
        FormTestingUtilities.type(dialog, 'bucket', 'agency-elsewhere');
        await save(fixture, dialog);

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(findMessage(errors)).toBe(
            `The settings of the transport are kept while backups are stored on it: ${BUCKET_BACKUPS.join(', ')}. Delete those first.`
        );
        expect(findDialog()).toBe(dialog);
        expect(backend.getTransports().find(transport => transport.id === BACKUP_TRANSPORT_IDS.bucket)?.settings['bucket']).toBe('agency-backups');
    });

    test('changes the settings of an SFTP server and keeps the login it has', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await open(root, 'Archive server');
        await waitForField(dialog, 'host');
        expect(await findOptions(dialog, 'login', 3)).toEqual(['The login it has', 'A password', 'A private key']);
        expect(dialog.querySelector<HTMLSelectElement>('select[name="login"]')?.selectedOptions[0]?.textContent.trim()).toBe('The login it has');
        expect(findPassword(dialog, 'Password')).toBeUndefined();
        expect(FormTestingUtilities.findInput(dialog, 'port')?.value).toBe('2222');
        FormTestingUtilities.type(dialog, 'host', 'archive2.example.com');
        await save(fixture, dialog);

        expect(backend.requests.find(request => request.method === 'PATCH')?.body).toEqual({ settings: { ...ARCHIVE_TRANSPORT.settings, host: 'archive2.example.com' } });
        expect(backend.getSecret(BACKUP_TRANSPORT_IDS.archive)).toEqual({ password: BACKUP_TRANSPORT_SECRET });
        await waitForClosed(dialog);
    });

    test('deletes a storage after asking, which says what happens to the backups on it', async () => {
        const [, root] = await render();

        root.querySelector<HTMLButtonElement>('button[aria-label="Delete Office server"]')?.click();
        const dialog: HTMLDialogElement = await waitForDialog('Delete the storage Office server?');
        expect(BackupTestingUtilities.getText(dialog)).toContain('What is stored on it stays there. While backups are stored on it, it can\'t be deleted');
        FormTestingUtilities.click(dialog, 'Delete');

        await vi.waitFor(() => expect(findRows(root)).toEqual(ROWS.slice(0, 3)));
        expect(backend.requests.find(request => request.method === 'DELETE')?.url).toBe(`/api/backup-transports/${BACKUP_TRANSPORT_IDS.officeServer}`);
    });

    test('removes nothing when the question is cancelled', async () => {
        const [, root] = await render();

        root.querySelector<HTMLButtonElement>('button[aria-label="Delete Office server"]')?.click();
        const dialog: HTMLDialogElement = await waitForDialog('Delete the storage Office server?');
        FormTestingUtilities.click(dialog, 'Cancel');
        await waitForClosed(dialog);

        expect(backend.requests.map(request => request.method)).toEqual(['GET', 'GET']);
        expect(findRows(root)).toEqual(ROWS);
    });

    test('hands the backups the api names when it refuses removing a storage they are stored on to the error handler', async () => {
        const errors: unknown[] = [];
        const [, root] = await render(undefined, undefined, undefined, errors);

        root.querySelector<HTMLButtonElement>('button[aria-label="Delete Office bucket"]')?.click();
        FormTestingUtilities.click(await waitForDialog('Delete the storage Office bucket?'), 'Delete');

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(findMessage(errors)).toBe(`The transport is stored on by backups: ${BUCKET_BACKUPS.join(', ')}. Delete those first.`);
        expect(findRows(root)).toEqual(ROWS);
    });

    test('says when there is no storage', async () => {
        const [, root] = await render(true, { transports: [] });

        expect(BackupTestingUtilities.getText(root)).toContain('There is no storage for the backups yet.');
    });

    test('hands the storage that couldn\'t be loaded to the error handler', async () => {
        const errors: unknown[] = [];
        const [, root] = await render(true, { unavailable: true }, undefined, errors);

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(BackupTestingUtilities.getText(root)).toContain('This list couldn\'t be loaded.');
    });
});