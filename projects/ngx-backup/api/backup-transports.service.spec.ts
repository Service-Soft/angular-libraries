import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, test } from 'vitest';
import { TenantBackupTransportKindModel, TenantBackupTransportModel } from 'zibri-contract';

import { BackupTestingUtilities } from '../fixtures/backup-testing.utilities';
import { BACKUP_TRANSPORT_IDS, BACKUP_TRANSPORT_KINDS, BACKUP_TRANSPORT_SECRET, BACKUP_TRANSPORTS, BACKUP_TRANSPORTS_BASE_URL, BUCKET_BACKUPS, BUCKET_TRANSPORT, OFFICE_SERVER_TRANSPORT } from '../fixtures/backup.fixtures';
import { FakeBackupTransportsBackend } from '../fixtures/fake-backup-transports-backend.model';
import { BackupTransportsService } from './backup-transports.service';

/**
 * Gets what a request rejected with.
 * @param request - The request.
 * @returns The error of the request.
 * @throws {Error} When the request didn't reject.
 */
async function findRefusal(request: Promise<unknown>): Promise<HttpErrorResponse> {
    try {
        await request;
    }
    catch (error) {
        if (error instanceof HttpErrorResponse) {
            return error;
        }
        throw error;
    }
    throw new Error('The request was not refused.');
}

describe('BackupTransportsService', () => {
    let backend: FakeBackupTransportsBackend;
    let service: BackupTransportsService;

    beforeEach(() => {
        backend = new FakeBackupTransportsBackend({ secret: BACKUP_TRANSPORT_SECRET, backups: { [BACKUP_TRANSPORT_IDS.bucket]: BUCKET_BACKUPS } });
        TestBed.configureTestingModule({ providers: BackupTestingUtilities.getProviders(backend) });
        service = TestBed.inject(BackupTransportsService);
    });

    test('loads the storage of the tenant at the baseUrl, without secrets', async () => {
        const transports: TenantBackupTransportModel[] = await service.resolveTransports();

        expect(transports).toEqual(BACKUP_TRANSPORTS);
        expect(backend.requests.map(request => `${request.method} ${request.url}`)).toEqual([`GET ${BACKUP_TRANSPORTS_BASE_URL}`]);
    });

    test('loads the kinds the tenant may add', async () => {
        const kinds: TenantBackupTransportKindModel[] = await service.resolveKinds();

        expect(kinds).toEqual(BACKUP_TRANSPORT_KINDS);
        expect(backend.requests.map(request => `${request.method} ${request.url}`)).toEqual([`GET ${BACKUP_TRANSPORTS_BASE_URL}/kinds`]);
    });

    test('adds a storage with its secret, and answers it without', async () => {
        const created: TenantBackupTransportModel = await service.createTransport({
            name: 'Second bucket',
            kind: 's3',
            settings: { ...BUCKET_TRANSPORT.settings, bucket: 'agency-copies' },
            secret: { secretAccessKey: BACKUP_TRANSPORT_SECRET }
        });

        expect(created).toMatchObject({ name: 'Second bucket', kind: 's3', settings: { ...BUCKET_TRANSPORT.settings, bucket: 'agency-copies' } });
        expect(Object.keys(created)).not.toContain('secret');
        expect(backend.getSecret(created.id)).toEqual({ secretAccessKey: BACKUP_TRANSPORT_SECRET });
    });

    test('rejects with the message of the api when the storage refuses the secret', async () => {
        const error: HttpErrorResponse = await findRefusal(service.createTransport({
            name: 'Second bucket',
            kind: 's3',
            settings: BUCKET_TRANSPORT.settings,
            secret: { secretAccessKey: 'wrong' }
        }));

        expect(error.status).toBe(400);
        expect(error.error).toMatchObject({ message: 'The transport Second bucket could not be written to: The storage refused the secret.' });
        expect(backend.getTransports()).toHaveLength(4);
    });

    test('changes a storage at its id, and only what is sent', async () => {
        const saved: TenantBackupTransportModel = await service.updateTransport(BACKUP_TRANSPORT_IDS.officeServer, { name: 'Office' });

        expect(saved).toEqual({ ...OFFICE_SERVER_TRANSPORT, name: 'Office' });
        expect(backend.requests[0]?.method).toBe('PATCH');
        expect(backend.requests[0]?.url).toBe(`${BACKUP_TRANSPORTS_BASE_URL}/${BACKUP_TRANSPORT_IDS.officeServer}`);
        expect(backend.requests[0]?.body).toEqual({ name: 'Office' });
    });

    test('encodes the id of a storage', async () => {
        const error: HttpErrorResponse = await findRefusal(service.updateTransport('a/b', { name: 'Office' }));

        expect(error.status).toBe(404);
        expect(backend.requests[0]?.url).toBe(`${BACKUP_TRANSPORTS_BASE_URL}/a%2Fb`);
    });

    test('removes a storage', async () => {
        await service.deleteTransport(BACKUP_TRANSPORT_IDS.officeServer);

        expect(backend.getTransports().map(transport => transport.id)).not.toContain(BACKUP_TRANSPORT_IDS.officeServer);
    });

    test('rejects removing a storage backups are stored on, with them in the error', async () => {
        const error: HttpErrorResponse = await findRefusal(service.deleteTransport(BACKUP_TRANSPORT_IDS.bucket));

        expect(error.status).toBe(409);
        expect(error.error).toMatchObject({ paragraphs: [`The transport is stored on by backups: ${BUCKET_BACKUPS.join(', ')}. Delete those first.`] });
        expect(backend.getTransports()).toHaveLength(4);
    });
});

describe('BackupTransportsService without a baseUrl', () => {
    test('says how to set the url of the routes', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), new FakeBackupTransportsBackend().provide()] });

        await expect(TestBed.inject(BackupTransportsService).resolveTransports()).rejects.toThrow('provideBackupConfig({ baseUrl })');
    });
});
