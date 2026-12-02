import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';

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

let backend: FakeBackupTransportsBackend;

/**
 * Renders the storage of the backups against a fake backend.
 * @param canManage - Whether the user manages the storage.
 * @param options - How the backend answers, by default a storage that accepts only BACKUP_TRANSPORT_SECRET, and a bucket
 * that backups are stored on.
 * @param webDav - The WebDAV connections of the tenant, those of the fixtures by default.
 * @returns The fixture and its element.
 */
async function render(
    canManage: boolean = true,
    options: FakeBackupTransportsBackendOptions = { secret: BACKUP_TRANSPORT_SECRET, backups: { [BACKUP_TRANSPORT_IDS.bucket]: BUCKET_BACKUPS } },
    webDav?: FakeWebDavConnectionsBackend
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    backend = new FakeBackupTransportsBackend(options);
    TestBed.configureTestingModule({ providers: BackupTestingUtilities.getProviders(backend, {}, webDav) });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    await BackupTestingUtilities.render(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

// by their headings: the chips of a form are list items as well
function findRows(root: HTMLElement): HTMLLIElement[] {
    return [...root.querySelectorAll('h3')].map(heading => heading.closest('li')).filter(row => row != undefined);
}

function findNames(root: HTMLElement): string[] {
    return findRows(root).map(row => BackupTestingUtilities.getText(row.querySelector('h3')));
}

function findRow(root: HTMLElement, name: string): HTMLLIElement {
    const row: HTMLLIElement | undefined = findRows(root).find(candidate => BackupTestingUtilities.getText(candidate.querySelector('h3')) === name);
    if (row == undefined) {
        throw new Error(`There is no storage "${name}".`);
    }
    return row;
}

function getStatus(root: HTMLElement): string {
    return BackupTestingUtilities.getText(root.querySelector('p[role="status"]'));
}

// the options to choose, without the empty one of the native select while nothing is chosen
function findOptions(root: HTMLElement, name: string): string[] {
    return [...root.querySelector<HTMLSelectElement>(`select[name="${name}"]`)?.options ?? []]
        .map(option => option.textContent.trim())
        .filter(text => text !== '');
}

async function openAdd(fixture: ComponentFixture<HostComponent>, root: HTMLElement, kind: string): Promise<void> {
    BackupTestingUtilities.findButton(root, 'Add storage').click();
    await BackupTestingUtilities.render(fixture);
    BackupTestingUtilities.choose(root, 'kind', kind);
    await BackupTestingUtilities.render(fixture);
}

async function submit(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<void> {
    await BackupTestingUtilities.render(fixture);
    BackupTestingUtilities.findButton(root, 'Save').click();
    await BackupTestingUtilities.render(fixture);
}

async function addChip(fixture: ComponentFixture<HostComponent>, root: HTMLElement, name: string, text: string): Promise<void> {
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

describe('TenantTransportsComponent', () => {
    beforeEach(() => {
        document.body.replaceChildren();
    });

    test('lists the storage by name with its kind and its settings in words, and nothing that changes it without canManage', async () => {
        const [, root] = await render(false);

        expect(BackupTestingUtilities.getText(root.querySelector('h2'))).toBe('Storage of the backups');
        expect(findRows(root).map(row => BackupTestingUtilities.getText(row))).toEqual([
            'Archive server Kind SFTP server Host archive.example.com Port 2222 Username backup Folder on the server /srv/backups/agency '
            + 'Fingerprint of the host key SHA256:nThbg6kXUpJWGl7E1IGOCspRomTxdCARLviKw6E5SY8',
            'Nextcloud Kind Folder of a Nextcloud Connection Nextcloud Folder Backups Shared with the users ada Shared with the groups management',
            'Office bucket Kind S3 bucket Endpoint https://s3.eu-central-1.amazonaws.com Bucket agency-backups Region eu-central-1 '
            + 'Folder in the bucket nightly Bucket named in The host, like agency-backups.s3.example.com Access key ID AKIAIOSFODNN7EXAMPLE',
            'Office server Kind Folder of a WebDAV server Connection Office server Folder The folder of the connection'
        ]);
        expect(root.querySelectorAll('button')).toHaveLength(0);
        // the kinds are only for the form adding storage
        expect(backend.requests.map(request => request.url)).toEqual(['/api/backup-transports']);
    });

    test('shows a kind of the app it doesn\'t know by its name, with its settings as they are, and only its name to change', async () => {
        const [fixture, root] = await render(true, { transports: [TAPE_TRANSPORT] });

        expect(BackupTestingUtilities.getText(findRow(root, 'Tape library'))).toContain('Kind tape library LTO-9 in the basement slots [4,5]');
        BackupTestingUtilities.findButton(root, 'Edit').click();
        await BackupTestingUtilities.render(fixture);
        expect([...root.querySelectorAll('form input, form select, form textarea')].map(input => input.getAttribute('name'))).toEqual(['name']);
        FormTestingUtilities.type(root, 'name', 'Tapes');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({ name: 'Tapes' });
        expect(findNames(root)).toEqual(['Tapes']);
    });

    test('adds a bucket once the api wrote to it, says so and gives the focus back', async () => {
        const [fixture, root] = await render();
        const addButton: HTMLButtonElement = BackupTestingUtilities.findButton(root, 'Add storage');

        await openAdd(fixture, root, 'S3 bucket');
        expect(addButton.getAttribute('aria-expanded')).toBe('true');
        FormTestingUtilities.type(root, 'name', ' Second bucket ');
        FormTestingUtilities.type(root, 'endpoint', 'https://s3.eu-west-1.amazonaws.com');
        FormTestingUtilities.type(root, 'bucket', 'agency-copies');
        FormTestingUtilities.type(root, 'region', 'eu-west-1');
        FormTestingUtilities.type(root, 'accessKeyId', 'AKIAI44QH8DHBEXAMPLE');
        FormTestingUtilities.type(root, 'secretAccessKey', BACKUP_TRANSPORT_SECRET);
        expect(FormTestingUtilities.findInput(root, 'secretAccessKey')?.type).toBe('password');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({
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
        expect(findNames(root)).toEqual(['Archive server', 'Nextcloud', 'Office bucket', 'Office server', 'Second bucket']);
        expect(BackupTestingUtilities.getText(findRow(root, 'Second bucket'))).toContain('Folder in the bucket The top of the bucket');
        expect(getStatus(root)).toBe('The storage Second bucket was added.');
        expect(root.querySelector('form')).toBeNull();
        expect(document.activeElement).toBe(addButton);
    });

    test('shows why the api refused the test of a storage in the form, which stays as it was', async () => {
        const [fixture, root] = await render();

        await openAdd(fixture, root, 'S3 bucket');
        FormTestingUtilities.type(root, 'name', 'Second bucket');
        FormTestingUtilities.type(root, 'endpoint', 'https://s3.eu-west-1.amazonaws.com');
        FormTestingUtilities.type(root, 'bucket', 'agency-copies');
        FormTestingUtilities.type(root, 'region', 'eu-west-1');
        FormTestingUtilities.type(root, 'accessKeyId', 'AKIAI44QH8DHBEXAMPLE');
        FormTestingUtilities.type(root, 'secretAccessKey', 'wrong');
        await submit(fixture, root);

        expect(BackupTestingUtilities.getText(root.querySelector('form [role="alert"] p'))).toBe(
            'The transport Second bucket could not be written to: The storage refused the secret.'
        );
        expect(FormTestingUtilities.findInput(root, 'bucket')?.value).toBe('agency-copies');
        expect(getStatus(root)).toBe('');
        expect(backend.getTransports()).toHaveLength(4);
    });

    test('offers only the kinds the api offers that it knows, and no button to add without one', async () => {
        const [fixture, root] = await render(true, { kinds: [{ name: 'sftp' }, { name: 'tape' }] });

        BackupTestingUtilities.findButton(root, 'Add storage').click();
        await BackupTestingUtilities.render(fixture);
        expect(findOptions(root, 'kind')).toEqual(['SFTP server']);

    });

    test('has no button adding storage while the api offers no kind it knows', async () => {
        const [, root] = await render(true, { kinds: [{ name: 'tape' }] });

        expect([...root.querySelectorAll('button')].map(button => button.textContent.trim())).not.toContain('Add storage');
        expect(BackupTestingUtilities.getText(root)).toContain('Edit');
    });

    test('adds an SFTP server that logs in with a private key and its passphrase', async () => {
        const [fixture, root] = await render(true, {});

        await openAdd(fixture, root, 'SFTP server');
        FormTestingUtilities.type(root, 'name', 'Second archive');
        FormTestingUtilities.type(root, 'host', 'second.example.com');
        FormTestingUtilities.type(root, 'username', 'backup');
        FormTestingUtilities.type(root, 'path', '/srv/backups');
        FormTestingUtilities.type(root, 'hostKeyFingerprint', 'SHA256:abc');
        expect(FormTestingUtilities.findInput(root, 'password')).not.toBeNull();
        BackupTestingUtilities.choose(root, 'login', 'A private key');
        await BackupTestingUtilities.render(fixture);
        expect(FormTestingUtilities.findInput(root, 'password')).toBeNull();
        BackupTestingUtilities.typeText(root, 'privateKey', '-----BEGIN OPENSSH PRIVATE KEY-----');
        FormTestingUtilities.type(root, 'passphrase', 'correct horse');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({
            name: 'Second archive',
            kind: 'sftp',
            // eslint-disable-next-line unicorn/no-null -- the api clears the port of an SFTP server with null
            settings: { host: 'second.example.com', port: null, username: 'backup', hostKeyFingerprint: 'SHA256:abc', path: '/srv/backups' },
            secret: { privateKey: '-----BEGIN OPENSSH PRIVATE KEY-----', passphrase: 'correct horse' }
        });
        expect(BackupTestingUtilities.getText(findRow(root, 'Second archive'))).toContain('Port 22');
    });

    test('adds a folder of a Nextcloud through one of the Nextcloud connections, shared with users and groups', async () => {
        const [fixture, root] = await render();

        await openAdd(fixture, root, 'Folder of a Nextcloud');
        expect(findOptions(root, 'connectionId')).toEqual(['Nextcloud']);
        FormTestingUtilities.type(root, 'name', 'Second Nextcloud');
        BackupTestingUtilities.choose(root, 'connectionId', 'Nextcloud');
        FormTestingUtilities.type(root, 'folder', 'Backups/Copies');
        await addChip(fixture, root, 'sharedWithUsers', 'grace');
        await addChip(fixture, root, 'sharedWithGroups', 'auditors');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({
            name: 'Second Nextcloud',
            kind: 'nextcloud',
            settings: { connectionId: WEB_DAV_IDS.nextcloud, folder: 'Backups/Copies', sharedWithUsers: ['grace'], sharedWithGroups: ['auditors'] },
            secret: {}
        });
    });

    test('offers the WebDAV connections for a folder of a WebDAV server, whose folder may be the one of the connection', async () => {
        const [fixture, root] = await render();

        await openAdd(fixture, root, 'Folder of a WebDAV server');
        expect(findOptions(root, 'connectionId')).toEqual(['Office server']);
        expect(FormTestingUtilities.findInput(root, 'folder')?.required).toBe(false);
        FormTestingUtilities.type(root, 'name', 'Office copy');
        BackupTestingUtilities.choose(root, 'connectionId', 'Office server');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({
            name: 'Office copy',
            kind: 'web-dav',
            settings: { connectionId: WEB_DAV_IDS.officeServer, folder: '' },
            secret: {}
        });
    });

    test('says when the tenant has no connection of the server a kind reaches its folder through', async () => {
        const [fixture, root] = await render(true, {}, new FakeWebDavConnectionsBackend({ connections: [OFFICE_SERVER_CONNECTION] }));

        await openAdd(fixture, root, 'Folder of a Nextcloud');

        expect(findOptions(root, 'connectionId')).toEqual([]);
        expect(BackupTestingUtilities.getText(root.querySelector('ui-input-select[name="connectionId"]'))).toContain(
            'There is no connection to a server of this kind yet. Add one to the WebDAV connections first.'
        );
        // the list shows a connection it doesn't know by its id
        expect(BackupTestingUtilities.getText(findRow(root, 'Nextcloud'))).toContain(`Connection ${WEB_DAV_IDS.nextcloud}`);
    });

    test('changes only the name of a storage, and keeps its secret, which the form never shows', async () => {
        const [fixture, root] = await render();
        const editButton: HTMLButtonElement = BackupTestingUtilities.findButton(findRow(root, 'Office bucket'), 'Edit');

        editButton.click();
        await BackupTestingUtilities.render(fixture);
        expect(BackupTestingUtilities.getText(root.querySelector('form'))).toContain('While backups are stored on it, only its name and its secret can change.');
        expect(FormTestingUtilities.findInput(root, 'bucket')?.value).toBe('agency-backups');
        expect(FormTestingUtilities.findInput(root, 'prefix')?.value).toBe('nightly');
        expect(FormTestingUtilities.findInput(root, 'secretAccessKey')?.value).toBe('');
        expect(FormTestingUtilities.findInput(root, 'secretAccessKey')?.required).toBe(false);
        FormTestingUtilities.type(root, 'name', 'Main bucket');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.method).toBe('PATCH');
        expect(backend.requests.at(-1)?.url).toBe(`/api/backup-transports/${BACKUP_TRANSPORT_IDS.bucket}`);
        expect(backend.requests.at(-1)?.body).toEqual({ name: 'Main bucket' });
        expect(getStatus(root)).toBe('The storage Main bucket was saved.');
        expect(document.activeElement).toBe(editButton);
    });

    test('sets a new secret of a storage backups are stored on, without its settings', async () => {
        const [fixture, root] = await render();

        BackupTestingUtilities.findButton(findRow(root, 'Office bucket'), 'Edit').click();
        await BackupTestingUtilities.render(fixture);
        FormTestingUtilities.type(root, 'secretAccessKey', BACKUP_TRANSPORT_SECRET);
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({ secret: { secretAccessKey: BACKUP_TRANSPORT_SECRET } });
        expect(root.querySelector('form')).toBeNull();
    });

    test('shows why the api refused changing the settings of a storage backups are stored on', async () => {
        const [fixture, root] = await render();

        BackupTestingUtilities.findButton(findRow(root, 'Office bucket'), 'Edit').click();
        await BackupTestingUtilities.render(fixture);
        FormTestingUtilities.type(root, 'bucket', 'agency-elsewhere');
        await submit(fixture, root);

        expect(BackupTestingUtilities.getText(root.querySelector('form [role="alert"] p'))).toBe(
            `The settings of the transport are kept while backups are stored on it: ${BUCKET_BACKUPS.join(', ')}. Delete those first.`
        );
        expect(backend.getTransports().find(transport => transport.id === BACKUP_TRANSPORT_IDS.bucket)?.settings['bucket']).toBe('agency-backups');
    });

    test('changes the settings of an SFTP server and keeps the login it has', async () => {
        const [fixture, root] = await render();

        BackupTestingUtilities.findButton(findRow(root, 'Archive server'), 'Edit').click();
        await BackupTestingUtilities.render(fixture);
        expect(root.querySelector<HTMLSelectElement>('select[name="login"]')?.selectedOptions[0]?.textContent.trim()).toBe('The login it has');
        expect(FormTestingUtilities.findInput(root, 'password')).toBeNull();
        expect(FormTestingUtilities.findInput(root, 'port')?.value).toBe('2222');
        FormTestingUtilities.type(root, 'host', 'archive2.example.com');
        await submit(fixture, root);

        expect(backend.requests.at(-1)?.body).toEqual({ settings: { ...ARCHIVE_TRANSPORT.settings, host: 'archive2.example.com' } });
        expect(backend.getSecret(BACKUP_TRANSPORT_IDS.archive)).toEqual({ password: BACKUP_TRANSPORT_SECRET });
    });

    test('removes a storage after asking, which says what happens to the backups on it', async () => {
        const [fixture, root] = await render();

        BackupTestingUtilities.findButton(findRow(root, 'Office server'), 'Remove').click();
        await BackupTestingUtilities.render(fixture);
        const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
        expect(BackupTestingUtilities.getText(dialog)).toContain('Remove the storage Office server?');
        expect(BackupTestingUtilities.getText(dialog)).toContain('What is stored on it stays there. While backups are stored on it, it can\'t be removed');
        BackupTestingUtilities.findButton(dialog ?? document, 'Remove').click();
        await BackupTestingUtilities.render(fixture);

        expect(backend.requests.at(-1)?.method).toBe('DELETE');
        expect(findNames(root)).toEqual(['Archive server', 'Nextcloud', 'Office bucket']);
        expect(getStatus(root)).toBe('The storage Office server was removed.');
        expect(document.activeElement).toBe(BackupTestingUtilities.findButton(root, 'Add storage'));
    });

    test('removes nothing when the question is cancelled', async () => {
        const [fixture, root] = await render();

        BackupTestingUtilities.findButton(findRow(root, 'Office server'), 'Remove').click();
        await BackupTestingUtilities.render(fixture);
        BackupTestingUtilities.findButton(document.querySelector('dialog[open]') ?? document, 'Cancel').click();
        await BackupTestingUtilities.render(fixture);

        expect(backend.requests.map(request => request.method)).toEqual(['GET', 'GET']);
        expect(findRows(root)).toHaveLength(4);
    });

    test('shows the backups the api names when it refuses removing a storage they are stored on', async () => {
        const [fixture, root] = await render();

        BackupTestingUtilities.findButton(findRow(root, 'Office bucket'), 'Remove').click();
        await BackupTestingUtilities.render(fixture);
        BackupTestingUtilities.findButton(document.querySelector('dialog[open]') ?? document, 'Remove').click();
        await BackupTestingUtilities.render(fixture);

        expect([...root.querySelectorAll('[role="alert"] p')].map(paragraph => BackupTestingUtilities.getText(paragraph))).toEqual([`The transport is stored on by backups: ${BUCKET_BACKUPS.join(', ')}. Delete those first.`]);
        expect(findRows(root)).toHaveLength(4);
    });

    test('says when there is no storage', async () => {
        const [, root] = await render(true, { transports: [] });

        expect(BackupTestingUtilities.getText(root.querySelector('ngx-backup-tenant-transports'))).toContain('There is no storage for the backups yet.');
        expect(root.querySelector('ul')).toBeNull();
    });

    test('says when the storage couldn\'t be loaded', async () => {
        const [, root] = await render(true, { unavailable: true });

        expect(BackupTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('The storage of the backups couldn\'t be loaded.');
        expect(BackupTestingUtilities.getText(root)).not.toContain('There is no storage for the backups yet.');
    });
});