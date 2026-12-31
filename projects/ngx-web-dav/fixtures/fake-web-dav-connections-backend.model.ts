import { HttpRequest } from '@angular/common/http';
import { Provider } from '@angular/core';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { ErrorResponseBody, TenantWebDavConnectionChangeModel, TenantWebDavConnectionModel, WebDavConnectionKind } from 'zibri-contract';

import { FakeWebDavConnectionsBackendOptions } from './fake-web-dav-connections-backend-options.model';
import { WEB_DAV_CONNECTIONS, WEB_DAV_CONNECTIONS_BASE_URL, WEB_DAV_PASSWORD, WEB_DAV_TENANT_ID } from './web-dav.fixtures';

/**
 * A connection as the fake keeps it, with the password it logs in with.
 */
type FakeStoredConnection = TenantWebDavConnectionModel & {
    /**
     * The password, which is never answered.
     */
    password: string
};

/**
 * The WebDAV connection routes of an api for the specs and stories, which keeps the connections in memory and answers
 * like the routes in the README of this library: it lists the connections by name, and tests a connection before it
 * adds or changes it, which refuses a connection without a kind, a Nextcloud whose url is not below /remote.php/dav/,
 * a url without https and a password other than the one of the options with 400, and a name that is taken with 409. Deleting answers 204, or 409 for a connection the options name a use of.
 *
 * Provide it as the backend of the HttpClient with provide, after provideHttpClient. Beside other fakes, hand its
 * findAnswer to the backend of HttpTestingUtilities first, which answers every other url with them.
 */
// like HttpTestingUtilities.provideBackend(request => backend.findAnswer(request) ?? findOtherAnswer(request))
export class FakeWebDavConnectionsBackend {
    /**
     * Every request it answered, in order, to check what was sent.
     */
    readonly requests: HttpRequest<unknown>[] = [];

    private readonly baseUrl: string;

    private readonly password: string | undefined;

    private readonly usages: Record<string, string[]>;

    private readonly unavailable: boolean;

    private stored: FakeStoredConnection[];

    private nextId: number = 1;

    constructor(options: FakeWebDavConnectionsBackendOptions = {}) {
        this.baseUrl = new URL(options.baseUrl ?? WEB_DAV_CONNECTIONS_BASE_URL, document.baseURI).pathname;
        this.password = options.password;
        this.usages = options.usages ?? {};
        this.unavailable = options.unavailable ?? false;
        this.stored = (options.connections ?? WEB_DAV_CONNECTIONS).map(connection => ({ ...connection, password: WEB_DAV_PASSWORD }));
    }

    /**
     * Gets the connections it has now, by name, as the api answers them.
     * @returns The connections, without their passwords.
     */
    getConnections(): TenantWebDavConnectionModel[] {
        return this.stored
            .map(connection => FakeWebDavConnectionsBackend.toModel(connection))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    /**
     * Gets the password a connection logs in with now, which the api never answers.
     * @param connectionId - The id of the connection.
     * @returns The password, or undefined for no such connection.
     */
    getPassword(connectionId: string): string | undefined {
        return this.stored.find(connection => connection.id === connectionId)?.password;
    }

    /**
     * Answers a request to the routes, and changes the connections like the api would.
     * @param request - The request.
     * @returns The answer, or undefined for a request to another url.
     */
    findAnswer(request: HttpRequest<unknown>): FakeAnswer | undefined {
        const path: string = new URL(request.url, document.baseURI).pathname;
        if (path !== this.baseUrl && !path.startsWith(`${this.baseUrl}/`)) {
            return undefined;
        }
        this.requests.push(request);
        if (this.unavailable) {
            return { status: 503 };
        }
        if (path === this.baseUrl) {
            switch (request.method) {
                case 'GET': {
                    return { status: 200, body: this.getConnections() };
                }
                case 'POST': {
                    return this.create(FakeWebDavConnectionsBackend.readChange(request.body));
                }
                default: {
                    return FakeWebDavConnectionsBackend.refuse(404, 'NotFoundError', [`There is no route ${request.method} ${path}.`]);
                }
            }
        }
        const connectionId: string = decodeURIComponent(path.slice(this.baseUrl.length + 1));
        const stored: FakeStoredConnection | undefined = this.stored.find(connection => connection.id === connectionId);
        if (stored == undefined) {
            return FakeWebDavConnectionsBackend.refuse(404, 'NotFoundError', [`There is no WebDAV connection ${connectionId}.`]);
        }
        switch (request.method) {
            case 'PATCH': {
                return this.update(stored, FakeWebDavConnectionsBackend.readChange(request.body));
            }
            case 'DELETE': {
                return this.delete(stored);
            }
            default: {
                return FakeWebDavConnectionsBackend.refuse(404, 'NotFoundError', [`There is no route ${request.method} ${path}.`]);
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

    private create(change: TenantWebDavConnectionChangeModel): FakeAnswer {
        const connection: FakeStoredConnection = {
            // apart from the ids of the fixtures, which start with a8
            id: `a9000000-0000-4000-8000-${String(this.nextId++).padStart(12, '0')}`,
            tenantId: WEB_DAV_TENANT_ID,
            name: change.name ?? '',
            kind: change.kind ?? WebDavConnectionKind.WEB_DAV,
            url: change.url ?? '',
            username: change.username ?? '',
            password: change.password ?? ''
        };
        // like the validation of the api, before anything is tested
        if (change.kind == undefined) {
            return FakeWebDavConnectionsBackend.refuse(400, 'ValidationError', ['kind is required']);
        }
        const refusal: FakeAnswer | undefined = this.findRefusal(connection, undefined);
        if (refusal != undefined) {
            return refusal;
        }
        this.stored.push(connection);
        return { status: 200, body: FakeWebDavConnectionsBackend.toModel(connection) };
    }

    private update(stored: FakeStoredConnection, change: TenantWebDavConnectionChangeModel): FakeAnswer {
        const changed: FakeStoredConnection = {
            ...stored,
            name: change.name ?? stored.name,
            kind: change.kind ?? stored.kind,
            url: change.url ?? stored.url,
            username: change.username ?? stored.username,
            password: change.password ?? stored.password
        };
        // like the api, it only tests what logs in, and only once that changed
        const loginChanged: boolean = changed.kind !== stored.kind
            || changed.url !== stored.url
            || changed.username !== stored.username
            || changed.password !== stored.password;
        const refusal: FakeAnswer | undefined = loginChanged
            ? this.findRefusal(changed, stored.id)
            : this.findNameRefusal(changed, stored.id);
        if (refusal != undefined) {
            return refusal;
        }
        this.stored = this.stored.map(connection => connection.id === stored.id ? changed : connection);
        return { status: 200, body: FakeWebDavConnectionsBackend.toModel(changed) };
    }

    private delete(stored: FakeStoredConnection): FakeAnswer {
        const usages: string[] = this.usages[stored.id] ?? [];
        if (usages.length) {
            return FakeWebDavConnectionsBackend.refuse(409, 'ConflictError', [
                `The WebDAV connection "${stored.name}" is in use, and can be deleted once nothing uses it.`,
                ...usages
            ]);
        }
        this.stored = this.stored.filter(connection => connection.id !== stored.id);
        return { status: 204 };
    }

    // the test of the api: the url of a Nextcloud, the url, then the login at the server, then the name. Like zibri, it
    // answers a failed test with a problem at the field to change.
    private findRefusal(connection: FakeStoredConnection, ownId: string | undefined): FakeAnswer | undefined {
        if (connection.kind === WebDavConnectionKind.NEXTCLOUD && !new URL(connection.url, 'https://invalid.example').pathname.includes('/remote.php/dav/')) {
            return FakeWebDavConnectionsBackend.refuseAt('url', 'nextcloudUrl', 'The url of a Nextcloud connection needs to be below /remote.php/dav/ of the server, such as https://cloud.example.com/remote.php/dav/.');
        }
        if (!connection.url.startsWith('https://')) {
            return FakeWebDavConnectionsBackend.refuseAt('url', 'https', 'The url of a WebDAV connection needs to start with https://.');
        }
        const loginRefused: boolean = this.password != undefined && connection.password !== this.password;
        return loginRefused
            ? FakeWebDavConnectionsBackend.refuseAt('password', 'credentials', 'The WebDAV server refused the username or the password.')
            : this.findNameRefusal(connection, ownId);
    }

    private static refuseAt(key: keyof TenantWebDavConnectionChangeModel, code: string, message: string): FakeAnswer {
        const body: ErrorResponseBody = {
            status: 400,
            name: 'ValidationError',
            message: 'Validation failed for request body',
            paragraphs: ['Validation failed for request body', `- ${key}: ${message}`],
            problems: [{ key, code, message }]
        };
        return { status: 400, body };
    }

    private findNameRefusal(connection: FakeStoredConnection, ownId: string | undefined): FakeAnswer | undefined {
        const taken: boolean = this.stored.some(candidate => candidate.id !== ownId && candidate.name === connection.name);
        const message: string = `There is a WebDAV connection named "${connection.name}" already.`;
        return taken ? FakeWebDavConnectionsBackend.refuse(409, 'ConflictError', [message]) : undefined;
    }

    private static refuse(status: number, name: string, paragraphs: string[]): FakeAnswer {
        const body: ErrorResponseBody = { status, name, message: paragraphs[0] ?? '', paragraphs };
        return { status, body };
    }

    private static toModel(connection: FakeStoredConnection): TenantWebDavConnectionModel {
        const { id, tenantId, name, kind, url, username } = connection;
        return { id, tenantId, name, kind, url, username };
    }

    // the body as the api reads it: only the strings it takes, and a kind of the enum
    private static readChange(body: unknown): TenantWebDavConnectionChangeModel {
        if (typeof body !== 'object' || body == undefined) {
            return {};
        }
        const read: (key: keyof TenantWebDavConnectionChangeModel) => string | undefined = key => {
            const value: unknown = Reflect.get(body, key);
            return typeof value === 'string' ? value : undefined;
        };
        const kind: WebDavConnectionKind | undefined = Object.values(WebDavConnectionKind).find(candidate => candidate === read('kind'));
        return { name: read('name'), kind, url: read('url'), username: read('username'), password: read('password') };
    }
}