import { HttpRequest } from '@angular/common/http';
import { Provider } from '@angular/core';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { ErrorResponseBody, TenantBackupTransportKindModel, TenantBackupTransportModel, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

import { WEB_DAV_TENANT_ID } from '../../ngx-web-dav/fixtures/web-dav.fixtures';
import { BACKUP_TRANSPORT_KINDS, BACKUP_TRANSPORT_SECRET, BACKUP_TRANSPORTS, BACKUP_TRANSPORTS_BASE_URL } from './backup.fixtures';
import { FakeBackupTransportsBackendOptions } from './fake-backup-transports-backend-options.model';

/**
 * A transport as the fake keeps it, with the secret it logs in with.
 */
type FakeStoredTransport = TenantBackupTransportModel & {
    /**
     * The secret, which is never answered.
     */
    secret: Record<string, unknown>
};

/**
 * What a request to add or change a transport sent, as the api reads it.
 */
type FakeTransportBody = {
    /**
     * The name, if it is a string.
     */
    name: string | undefined,
    /**
     * The kind, if it is a string.
     */
    kind: string | undefined,
    /**
     * The settings, if they are an object.
     */
    settings: Record<string, unknown> | undefined,
    /**
     * The secret, if it is an object.
     */
    secret: Record<string, unknown> | undefined
};

/**
 * The backup transport routes of an api for the specs and stories, which keeps the transports in memory and answers
 * like the routes in the README of this library: it lists the transports by name and the kinds of the options, and
 * tests a transport before it adds it or changes its settings or secret, which refuses a kind the options don't offer,
 * a transport without a connection or a secret, and a secret other than the one of the options with 400, and a name
 * that is taken with 409. Removing a transport, or changing its settings, while backups are stored on it is refused with
 * 409 as well.
 *
 * Provide it as the backend of the HttpClient with provide, after provideHttpClient. Beside other fakes, like the
 * WebDAV connections of ngx-web-dav, hand its findAnswer to the backend of HttpTestingUtilities first.
 */
export class FakeBackupTransportsBackend {
    /**
     * Every request it answered, in order, to check what was sent.
     */
    readonly requests: HttpRequest<unknown>[] = [];

    private readonly baseUrl: string;

    private readonly kinds: TenantBackupTransportKindModel[];

    private readonly secret: string | undefined;

    private readonly backups: Record<string, string[]>;

    private readonly unavailable: boolean;

    private stored: FakeStoredTransport[];

    private nextId: number = 1;

    constructor(options: FakeBackupTransportsBackendOptions = {}) {
        this.baseUrl = new URL(options.baseUrl ?? BACKUP_TRANSPORTS_BASE_URL, document.baseURI).pathname;
        this.kinds = options.kinds ?? BACKUP_TRANSPORT_KINDS;
        this.secret = options.secret;
        this.backups = options.backups ?? {};
        this.unavailable = options.unavailable ?? false;
        this.stored = (options.transports ?? BACKUP_TRANSPORTS).map(transport => ({
            ...transport,
            secret: FakeBackupTransportsBackend.resolveFixtureSecret(transport.kind)
        }));
    }

    /**
     * Gets the transports it has now, by name, as the api answers them.
     * @returns The transports, without their secrets.
     */
    getTransports(): TenantBackupTransportModel[] {
        return this.stored
            .map(transport => FakeBackupTransportsBackend.toModel(transport))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    /**
     * Gets the secret a transport logs in with now, which the api never answers.
     * @param transportId - The id of the transport.
     * @returns The secret, or undefined for no such transport.
     */
    getSecret(transportId: string): Record<string, unknown> | undefined {
        return this.stored.find(transport => transport.id === transportId)?.secret;
    }

    /**
     * Answers a request to the routes, and changes the transports like the api would.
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
                    return { status: 200, body: this.getTransports() };
                }
                case 'POST': {
                    return this.create(FakeBackupTransportsBackend.readBody(request.body));
                }
                default: {
                    return FakeBackupTransportsBackend.refuse(404, 'NotFoundError', [`There is no route ${request.method} ${path}.`]);
                }
            }
        }
        if (path === `${this.baseUrl}/kinds` && request.method === 'GET') {
            return { status: 200, body: this.kinds };
        }
        const transportId: string = decodeURIComponent(path.slice(this.baseUrl.length + 1));
        const stored: FakeStoredTransport | undefined = this.stored.find(transport => transport.id === transportId);
        if (stored == undefined) {
            return FakeBackupTransportsBackend.refuse(404, 'NotFoundError', [`There is no backup transport ${transportId}.`]);
        }
        switch (request.method) {
            case 'PATCH': {
                return this.update(stored, FakeBackupTransportsBackend.readBody(request.body));
            }
            case 'DELETE': {
                return this.delete(stored);
            }
            default: {
                return FakeBackupTransportsBackend.refuse(404, 'NotFoundError', [`There is no route ${request.method} ${path}.`]);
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

    private create(body: FakeTransportBody): FakeAnswer {
        if (body.kind == undefined || !this.kinds.some(kind => kind.name === body.kind)) {
            const message: string = `A transport needs to be one of ${this.kinds.map(kind => kind.name).join(', ')}.`;
            return FakeBackupTransportsBackend.refuse(400, 'BadRequestError', [message]);
        }
        const transport: FakeStoredTransport = {
            // apart from the ids of the fixtures, which start with c8
            id: `c9000000-0000-4000-8000-${String(this.nextId++).padStart(12, '0')}`,
            tenantId: WEB_DAV_TENANT_ID,
            name: body.name ?? '',
            kind: body.kind,
            settings: body.settings ?? {},
            secret: body.secret ?? {}
        };
        const refusal: FakeAnswer | undefined = this.findTestRefusal(transport) ?? this.findNameRefusal(transport);
        if (refusal != undefined) {
            return refusal;
        }
        this.stored.push(transport);
        return { status: 200, body: FakeBackupTransportsBackend.toModel(transport) };
    }

    private update(stored: FakeStoredTransport, body: FakeTransportBody): FakeAnswer {
        const changed: FakeStoredTransport = {
            ...stored,
            name: body.name ?? stored.name,
            settings: body.settings ?? stored.settings,
            secret: body.secret ?? stored.secret
        };
        const backups: string[] = this.backups[stored.id] ?? [];
        // like the api: the backups stored on it are where its settings lead, so they can't change while there are any
        if (body.settings != undefined && backups.length) {
            const message: string = `The settings of the transport are kept while backups are stored on it: ${backups.join(', ')}. `
                + 'Delete those first.';
            return FakeBackupTransportsBackend.refuse(409, 'ConflictError', [message]);
        }
        const tested: boolean = body.settings != undefined || body.secret != undefined;
        const refusal: FakeAnswer | undefined = (tested ? this.findTestRefusal(changed) : undefined) ?? this.findNameRefusal(changed);
        if (refusal != undefined) {
            return refusal;
        }
        this.stored = this.stored.map(transport => transport.id === stored.id ? changed : transport);
        return { status: 200, body: FakeBackupTransportsBackend.toModel(changed) };
    }

    private delete(stored: FakeStoredTransport): FakeAnswer {
        const backups: string[] = this.backups[stored.id] ?? [];
        if (backups.length) {
            const message: string = `The transport is stored on by backups: ${backups.join(', ')}. Delete those first.`;
            return FakeBackupTransportsBackend.refuse(409, 'ConflictError', [message]);
        }
        this.stored = this.stored.filter(transport => transport.id !== stored.id);
        return { status: 204 };
    }

    // the test of the api: what the kind needs, then writing a small file with the secret
    private findTestRefusal(transport: FakeStoredTransport): FakeAnswer | undefined {
        const secret: unknown = this.resolveLogin(transport);
        const hasPassword: boolean = transport.secret['password'] != undefined;
        const hasPrivateKey: boolean = transport.secret['privateKey'] != undefined;
        if (transport.kind === ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP && hasPassword === hasPrivateKey) {
            const message: string = 'The secret of an SFTP server needs to be a password or a private key, exactly one of them.';
            return FakeBackupTransportsBackend.refuse(400, 'BadRequestError', [message]);
        }
        if ((transport.kind === ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV || transport.kind === ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD)
            && typeof transport.settings['connectionId'] !== 'string') {
            return FakeBackupTransportsBackend.refuse(400, 'ValidationError', ['connectionId is required']);
        }
        if (this.secret == undefined || secret === undefined || secret === this.secret) {
            return undefined;
        }
        const message: string = `The transport ${transport.name} could not be written to: The storage refused the secret.`;
        return FakeBackupTransportsBackend.refuse(400, 'BadRequestError', [message]);
    }

    // what logs in of the secret of a bucket or an SFTP server, undefined for a kind whose secret is the connection's
    private resolveLogin(transport: FakeStoredTransport): unknown {
        switch (transport.kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                return transport.secret['secretAccessKey'];
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                return transport.secret['password'] ?? transport.secret['privateKey'];
            }
            default: {
                return undefined;
            }
        }
    }

    private findNameRefusal(transport: FakeStoredTransport): FakeAnswer | undefined {
        const taken: boolean = this.stored.some(candidate => candidate.id !== transport.id && candidate.name === transport.name);
        const message: string = 'Another TenantBackupTransport already holds these values for "name".';
        return taken ? FakeBackupTransportsBackend.refuse(409, 'ConflictError', [message]) : undefined;
    }

    private static resolveFixtureSecret(kind: string): Record<string, unknown> {
        switch (kind) {
            case ZIBRI_BACKUP_TRANSPORT_KINDS.S3: {
                return { secretAccessKey: BACKUP_TRANSPORT_SECRET };
            }
            case ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP: {
                return { password: BACKUP_TRANSPORT_SECRET };
            }
            default: {
                return {};
            }
        }
    }

    private static refuse(status: number, name: string, paragraphs: string[]): FakeAnswer {
        const body: ErrorResponseBody = { status, name, message: paragraphs[0] ?? '', paragraphs };
        return { status, body };
    }

    private static toModel(transport: FakeStoredTransport): TenantBackupTransportModel {
        const { id, tenantId, name, kind, settings } = transport;
        return { id, tenantId, name, kind, settings };
    }

    // the body as the api reads it: strings for the name and the kind, objects for the settings and the secret
    private static readBody(body: unknown): FakeTransportBody {
        if (typeof body !== 'object' || body == undefined) {
            return { name: undefined, kind: undefined, settings: undefined, secret: undefined };
        }
        const readString: (key: string) => string | undefined = key => {
            const value: unknown = Reflect.get(body, key);
            return typeof value === 'string' ? value : undefined;
        };
        const readObject: (key: string) => Record<string, unknown> | undefined = key => {
            const value: unknown = Reflect.get(body, key);
            return typeof value === 'object' && value != undefined && !Array.isArray(value)
                ? Object.fromEntries(Object.entries(value))
                : undefined;
        };
        return { name: readString('name'), kind: readString('kind'), settings: readObject('settings'), secret: readObject('secret') };
    }
}