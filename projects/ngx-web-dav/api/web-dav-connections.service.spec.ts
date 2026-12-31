import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, test } from 'vitest';
import { TenantWebDavConnectionModel, WebDavConnectionKind } from 'zibri-contract';

import { FakeWebDavConnectionsBackend } from '../fixtures/fake-web-dav-connections-backend.model';
import { WebDavTestingUtilities } from '../fixtures/web-dav-testing.utilities';
import { NEXTCLOUD_CONNECTION, NEXTCLOUD_USAGES, OFFICE_SERVER_CONNECTION, WEB_DAV_CONNECTIONS_BASE_URL, WEB_DAV_IDS, WEB_DAV_PASSWORD } from '../fixtures/web-dav.fixtures';
import { WebDavConnectionsService } from './web-dav-connections.service';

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

describe('WebDavConnectionsService', () => {
    let backend: FakeWebDavConnectionsBackend;
    let service: WebDavConnectionsService;

    beforeEach(() => {
        backend = new FakeWebDavConnectionsBackend({ password: WEB_DAV_PASSWORD, usages: { [WEB_DAV_IDS.nextcloud]: NEXTCLOUD_USAGES } });
        TestBed.configureTestingModule({ providers: WebDavTestingUtilities.getProviders(backend) });
        service = TestBed.inject(WebDavConnectionsService);
    });

    test('loads the connections of the tenant at the baseUrl, without their passwords', async () => {
        const connections: TenantWebDavConnectionModel[] = await service.resolveConnections();

        expect(connections).toEqual([NEXTCLOUD_CONNECTION, OFFICE_SERVER_CONNECTION]);
        expect(backend.requests.map(request => `${request.method} ${request.url}`)).toEqual([`GET ${WEB_DAV_CONNECTIONS_BASE_URL}`]);
    });

    test('adds a connection with its password, and counts the change', async () => {
        const created: TenantWebDavConnectionModel = await service.createConnection({
            name: 'Archive',
            kind: WebDavConnectionKind.WEB_DAV,
            url: 'https://archive.example.com/dav/',
            username: 'ada',
            password: WEB_DAV_PASSWORD
        });

        expect(created).toEqual(backend.getConnections()[0]);
        expect(created).toMatchObject({
            tenantId: NEXTCLOUD_CONNECTION.tenantId,
            name: 'Archive',
            kind: WebDavConnectionKind.WEB_DAV,
            url: 'https://archive.example.com/dav/',
            username: 'ada'
        });
        expect(backend.requests[0]?.body).toEqual({
            name: 'Archive',
            kind: WebDavConnectionKind.WEB_DAV,
            url: 'https://archive.example.com/dav/',
            username: 'ada',
            password: WEB_DAV_PASSWORD
        });
        expect(service.revision()).toBe(1);
    });

    test('rejects with the problem at the password when the server refuses it, and counts nothing', async () => {
        const error: HttpErrorResponse = await findRefusal(service.createConnection({
            name: 'Archive',
            kind: WebDavConnectionKind.WEB_DAV,
            url: 'https://archive.example.com/dav/',
            username: 'ada',
            password: 'wrong'
        }));

        expect(error.status).toBe(400);
        expect(error.error).toMatchObject({ problems: [{ key: 'password', message: 'The WebDAV server refused the username or the password.' }] });
        expect(service.revision()).toBe(0);
    });

    test('changes a connection at its id, and only what is sent', async () => {
        const saved: TenantWebDavConnectionModel = await service.updateConnection(WEB_DAV_IDS.officeServer, { username: 'grace' });

        expect(saved).toEqual({ ...OFFICE_SERVER_CONNECTION, username: 'grace' });
        expect(backend.requests[0]?.method).toBe('PATCH');
        expect(backend.requests[0]?.url).toBe(`${WEB_DAV_CONNECTIONS_BASE_URL}/${WEB_DAV_IDS.officeServer}`);
        expect(backend.requests[0]?.body).toEqual({ username: 'grace' });
        expect(service.revision()).toBe(1);
    });

    test('rejects a new password the server refuses, which the connection then keeps', async () => {
        const error: HttpErrorResponse = await findRefusal(service.updateConnection(WEB_DAV_IDS.officeServer, { password: 'wrong' }));

        expect(error.status).toBe(400);
        expect(backend.getPassword(WEB_DAV_IDS.officeServer)).toBe(WEB_DAV_PASSWORD);
        expect(service.revision()).toBe(0);
    });

    test('encodes the id of a connection', async () => {
        const error: HttpErrorResponse = await findRefusal(service.updateConnection('a/b', { name: 'Archive' }));

        expect(error.status).toBe(404);
        expect(backend.requests[0]?.url).toBe(`${WEB_DAV_CONNECTIONS_BASE_URL}/a%2Fb`);
    });

    test('deletes a connection, and counts the change', async () => {
        await service.deleteConnection(WEB_DAV_IDS.officeServer);

        expect(backend.getConnections()).toEqual([NEXTCLOUD_CONNECTION]);
        expect(service.revision()).toBe(1);
    });

    test('rejects deleting a connection that is used, with every use in the paragraphs of the error', async () => {
        const error: HttpErrorResponse = await findRefusal(service.deleteConnection(WEB_DAV_IDS.nextcloud));

        expect(error.status).toBe(409);
        expect(error.error).toMatchObject({ paragraphs: [expect.stringContaining('"Nextcloud" is in use'), ...NEXTCLOUD_USAGES] });
        expect(backend.getConnections()).toHaveLength(2);
        expect(service.revision()).toBe(0);
    });
});

describe('WebDavConnectionsService without a baseUrl', () => {
    test('says how to set the url of the routes', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), new FakeWebDavConnectionsBackend().provide()] });

        await expect(TestBed.inject(WebDavConnectionsService).resolveConnections()).rejects.toThrow('provideWebDavConfig({ baseUrl })');
    });
});