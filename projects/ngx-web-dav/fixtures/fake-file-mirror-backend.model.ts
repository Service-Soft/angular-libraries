import { HttpParams, HttpRequest } from '@angular/common/http';
import { Provider } from '@angular/core';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { ErrorResponseBody, FileMirrorShareLinkModel, MirroredFileConflictResolution, MirroredFileModel, PaginationResult, TenantWebDavConnectionModel, WebDavConnectionKind } from 'zibri-contract';

import { FakeFileMirrorBackendOptions } from './fake-file-mirror-backend-options.model';
import { FILE_MIRROR_BASE_URL, MIRRORED_FILE_CONFLICTS, WEB_DAV_CONNECTIONS, WEB_DAV_TENANT_ID } from './web-dav.fixtures';

/**
 * The file mirror routes of an api for the specs and stories, which keeps the conflicts and the share links in memory
 * and answers like the routes in the README of this library: it lists the conflicts the latest first, a page at a
 * time, and removes a conflict once it is resolved, answering 204. It answers the link of a path, the same one again,
 * and refuses a connection that is not to a Nextcloud with 400 and a path the options name as empty with 404. While the
 * options say the server is down, resolving and the share links are refused with 503.
 *
 * Provide it as the backend of the HttpClient with provide, after provideHttpClient. Beside other fakes, hand its
 * findAnswer to the backend of HttpTestingUtilities with theirs, which answers every other url with them.
 */
export class FakeFileMirrorBackend {
    /**
     * Every request it answered, in order, to check what was sent.
     */
    readonly requests: HttpRequest<unknown>[] = [];

    private readonly baseUrl: string;

    private readonly emptyPaths: string[];

    private readonly serverDown: boolean;

    private readonly unavailable: boolean;

    private conflicts: MirroredFileModel[];

    private readonly links: Map<string, FileMirrorShareLinkModel> = new Map();

    private nextId: number = 1;

    constructor(options: FakeFileMirrorBackendOptions = {}) {
        this.baseUrl = new URL(options.baseUrl ?? FILE_MIRROR_BASE_URL, document.baseURI).pathname;
        this.emptyPaths = options.emptyPaths ?? [];
        this.serverDown = options.serverDown ?? false;
        this.unavailable = options.unavailable ?? false;
        this.conflicts = [...options.conflicts ?? MIRRORED_FILE_CONFLICTS];
    }

    /**
     * Gets the mirrored files in conflict it has now, the latest first.
     * @returns The files.
     */
    getConflicts(): MirroredFileModel[] {
        return [...this.conflicts];
    }

    /**
     * Gets the share links it has now.
     * @returns The links.
     */
    getShareLinks(): FileMirrorShareLinkModel[] {
        return [...this.links.values()];
    }

    /**
     * Answers a request to the routes, and changes the conflicts and links like the api would.
     * @param request - The request.
     * @returns The answer, or undefined for a request to another url.
     */
    findAnswer(request: HttpRequest<unknown>): FakeAnswer | undefined {
        const path: string = new URL(request.url, document.baseURI).pathname;
        if (!path.startsWith(`${this.baseUrl}/`)) {
            return undefined;
        }
        this.requests.push(request);
        if (this.unavailable) {
            return { status: 503 };
        }
        const segments: string[] = path.slice(this.baseUrl.length + 1).split('/')
            .map(segment => decodeURIComponent(segment));
        const route: string = `${request.method} ${segments[0] ?? ''}`;
        switch (route) {
            case 'GET conflicts': {
                return this.findPage(request.params);
            }
            case 'POST conflicts': {
                return segments[2] === 'resolution'
                    ? this.resolve(segments[1] ?? '', request.body)
                    : FakeFileMirrorBackend.refuseRoute(request, path);
            }
            case 'POST share-links': {
                return this.share(request.body);
            }
            case 'DELETE share-links': {
                return this.revoke(request.params.get('connectionId') ?? '', request.params.get('path') ?? '');
            }
            default: {
                return FakeFileMirrorBackend.refuseRoute(request, path);
            }
        }
    }

    /**
     * Provides it as the backend of the HttpClient, which answers right away. A request to another url fails with 404.
     * @returns The provider, after provideHttpClient.
     */
    provide(): Provider {
        return HttpTestingUtilities.provideBackend(request => this.findAnswer(request));
    }

    private findPage(params: HttpParams): FakeAnswer {
        const page: number = Number(params.get('page') ?? '1');
        const limit: number = Number(params.get('limit') ?? '20');
        const body: PaginationResult<MirroredFileModel> = {
            items: this.conflicts.slice((page - 1) * limit, page * limit),
            totalAmount: this.conflicts.length
        };
        return { status: 200, body };
    }

    private resolve(mirroredFileId: string, body: unknown): FakeAnswer {
        const resolution: unknown = typeof body === 'object' && body != undefined ? Reflect.get(body, 'resolution') : undefined;
        if (!Object.values(MirroredFileConflictResolution).some(candidate => candidate === resolution)) {
            return FakeFileMirrorBackend.refuse(400, 'ValidationError', ['resolution needs to be one of OVERWRITE, STOP_MIRRORING']);
        }
        const file: MirroredFileModel | undefined = this.conflicts.find(candidate => candidate.id === mirroredFileId);
        if (file == undefined) {
            return FakeFileMirrorBackend.refuse(404, 'NotFoundError', [`There is no mirrored file ${mirroredFileId}.`]);
        }
        if (this.serverDown) {
            return FakeFileMirrorBackend.refuseServerDown();
        }
        this.conflicts = this.conflicts.filter(candidate => candidate.id !== mirroredFileId);
        return { status: 204 };
    }

    private share(body: unknown): FakeAnswer {
        const read: (key: string) => string | undefined = key => {
            const value: unknown = typeof body === 'object' && body != undefined ? Reflect.get(body, key) : undefined;
            return typeof value === 'string' ? value : undefined;
        };
        const connectionId: string = read('connectionId') ?? '';
        const path: string = read('path') ?? '';
        const refusal: FakeAnswer | undefined = this.findShareRefusal(connectionId);
        if (refusal != undefined) {
            return refusal;
        }
        if (this.emptyPaths.includes(path)) {
            return FakeFileMirrorBackend.refuse(404, 'NotFoundError', ['The WebDAV server has nothing at the path.']);
        }
        const key: string = `${connectionId}:${path}`;
        const stored: FileMirrorShareLinkModel | undefined = this.links.get(key);
        if (stored != undefined) {
            return { status: 200, body: stored };
        }
        const id: number = this.nextId++;
        const link: FileMirrorShareLinkModel = {
            id: `c9000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
            tenantId: WEB_DAV_TENANT_ID,
            connectionId,
            path,
            shareId: String(400 + id),
            url: `https://cloud.example.com/s/Lk${String(id).padStart(4, '0')}qWm7Zr`,
            expiresOn: read('expiresOn'),
            createdAt: new Date('2026-11-26T10:00:00Z')
        };
        this.links.set(key, link);
        return { status: 200, body: link };
    }

    private revoke(connectionId: string, path: string): FakeAnswer {
        const refusal: FakeAnswer | undefined = this.findShareRefusal(connectionId);
        if (refusal != undefined) {
            return refusal;
        }
        this.links.delete(`${connectionId}:${path}`);
        return { status: 204 };
    }

    private findShareRefusal(connectionId: string): FakeAnswer | undefined {
        const connection: TenantWebDavConnectionModel | undefined = WEB_DAV_CONNECTIONS.find(candidate => candidate.id === connectionId);
        if (connection == undefined) {
            return FakeFileMirrorBackend.refuse(404, 'NotFoundError', [`There is no WebDAV connection ${connectionId}.`]);
        }
        if (connection.kind !== WebDavConnectionKind.NEXTCLOUD) {
            const message: string = 'A share link needs a connection to a Nextcloud, and the WebDAV connection '
                + `"${connection.name}" is to another server.`;
            return FakeFileMirrorBackend.refuse(400, 'BadRequestError', [message]);
        }
        return this.serverDown ? FakeFileMirrorBackend.refuseServerDown() : undefined;
    }

    private static refuseServerDown(): FakeAnswer {
        return FakeFileMirrorBackend.refuse(503, 'ServiceUnavailableError', ['The WebDAV server cannot be reached.']);
    }

    private static refuseRoute(request: HttpRequest<unknown>, path: string): FakeAnswer {
        return FakeFileMirrorBackend.refuse(404, 'NotFoundError', [`There is no route ${request.method} ${path}.`]);
    }

    private static refuse(status: number, name: string, paragraphs: string[]): FakeAnswer {
        const body: ErrorResponseBody = { status, name, message: paragraphs[0] ?? '', paragraphs };
        return { status, body };
    }
}