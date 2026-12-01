import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, test } from 'vitest';
import { FileMirrorShareLinkModel, MirroredFileConflictResolution, MirroredFileModel, PaginationResult } from 'zibri-contract';

import { FakeFileMirrorBackend } from '../fixtures/fake-file-mirror-backend.model';
import { WebDavTestingUtilities } from '../fixtures/web-dav-testing.utilities';
import { CHANGED_MIRRORED_FILE, FILE_MIRROR_BASE_URL, MIRRORED_FILE_IDS, MOVED_MIRRORED_FILE, SHARED_FOLDER_PATH, WEB_DAV_IDS } from '../fixtures/web-dav.fixtures';
import { FileMirrorService } from './file-mirror.service';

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

describe('FileMirrorService', () => {
    let backend: FakeFileMirrorBackend;
    let service: FileMirrorService;

    beforeEach(() => {
        backend = new FakeFileMirrorBackend();
        TestBed.configureTestingModule({ providers: WebDavTestingUtilities.getFileMirrorProviders(backend) });
        service = TestBed.inject(FileMirrorService);
    });

    test('loads a page of the conflicts at the fileMirrorBaseUrl, with their dates as Date', async () => {
        const page: PaginationResult<MirroredFileModel> = await service.resolveConflictPage(1, 2);

        expect(page).toEqual({ items: [CHANGED_MIRRORED_FILE, MOVED_MIRRORED_FILE], totalAmount: 3 });
        expect(page.items[0]?.conflictAt).toBeInstanceOf(Date);
        expect(backend.requests.map(request => `${request.method} ${request.urlWithParams}`)).toEqual([`GET ${FILE_MIRROR_BASE_URL}/conflicts?page=1&limit=2`]);
    });

    test('resolves a conflict at the id of the file, with the resolution in the body', async () => {
        await service.resolveConflict(MIRRORED_FILE_IDS.moved, MirroredFileConflictResolution.STOP_MIRRORING);

        expect(backend.requests[0]?.url).toBe(`${FILE_MIRROR_BASE_URL}/conflicts/${MIRRORED_FILE_IDS.moved}/resolution`);
        expect(backend.requests[0]?.body).toEqual({ resolution: MirroredFileConflictResolution.STOP_MIRRORING });
        expect(backend.getConflicts().map(file => file.id)).toEqual([MIRRORED_FILE_IDS.changed, MIRRORED_FILE_IDS.missing]);
    });

    test('rejects resolving a conflict while the server can\'t be reached with the message of the api', async () => {
        backend = new FakeFileMirrorBackend({ serverDown: true });
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: WebDavTestingUtilities.getFileMirrorProviders(backend) });

        const error: HttpErrorResponse = await findRefusal(TestBed.inject(FileMirrorService).resolveConflict(MIRRORED_FILE_IDS.changed, MirroredFileConflictResolution.OVERWRITE));

        expect(error.status).toBe(503);
        expect(error.error).toMatchObject({ message: 'The WebDAV server cannot be reached.' });
        expect(backend.getConflicts()).toHaveLength(3);
    });

    test('loads the link of a path, the same one again, and revokes it with the connection and the path as params', async () => {
        const link: FileMirrorShareLinkModel = await service.resolveShareLink({ connectionId: WEB_DAV_IDS.nextcloud, path: SHARED_FOLDER_PATH, expiresOn: '2027-01-31' });
        const again: FileMirrorShareLinkModel = await service.resolveShareLink({ connectionId: WEB_DAV_IDS.nextcloud, path: SHARED_FOLDER_PATH });
        await service.revokeShareLink(WEB_DAV_IDS.nextcloud, SHARED_FOLDER_PATH);

        expect(link).toMatchObject({ path: SHARED_FOLDER_PATH, expiresOn: '2027-01-31' });
        expect(link.createdAt).toBeInstanceOf(Date);
        expect(again).toEqual(link);
        expect(backend.requests.at(-1)?.method).toBe('DELETE');
        expect(backend.requests.at(-1)?.url).toBe(`${FILE_MIRROR_BASE_URL}/share-links`);
        expect(backend.requests.at(-1)?.params.get('connectionId')).toBe(WEB_DAV_IDS.nextcloud);
        expect(backend.requests.at(-1)?.params.get('path')).toBe(SHARED_FOLDER_PATH);
        expect(backend.getShareLinks()).toEqual([]);
    });
});

describe('FileMirrorService without a fileMirrorBaseUrl', () => {
    test('says how to set the url of the routes', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), new FakeFileMirrorBackend().provide()] });

        await expect(TestBed.inject(FileMirrorService).resolveConflictPage(1, 20)).rejects.toThrow('provideWebDavConfig({ fileMirrorBaseUrl })');
    });
});