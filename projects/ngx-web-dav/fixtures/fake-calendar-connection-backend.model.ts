/* eslint-disable unicorn/no-null -- the api answers no connection, and one that is not paused, with null */
import { HttpRequest } from '@angular/common/http';
import { Provider } from '@angular/core';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { ErrorResponseBody, UserCalendarConnectionChangeModel, UserCalendarConnectionModel, WebDavConnectionKind } from 'zibri-contract';

import { FakeCalendarConnectionBackendOptions } from './fake-calendar-connection-backend-options.model';
import { CALENDAR_CONNECTION, CALENDAR_CONNECTION_URL, CALENDAR_PATH, WEB_DAV_PASSWORD } from './web-dav.fixtures';

/**
 * A connection as the fake keeps it, with the password it logs in with.
 */
type FakeStoredCalendarConnection = UserCalendarConnectionModel & {
    /**
     * The password, which is never answered.
     */
    password: string
};

/**
 * The routes of the calendar connection of the current user of an api for the specs and stories, which keeps the
 * connection in memory and answers like zibri: it tests a connection before it adds or changes it, and again with
 * `POST /test`, which refuses a url without https, a password other than the one of the options and a calendar the
 * server does not have with 400, at the field to change. A test that passes resumes a paused connection. A second
 * connection is refused with 409.
 *
 * Provide it as the backend of the HttpClient with provide, after provideHttpClient.
 */
export class FakeCalendarConnectionBackend {
    /**
     * Every request it answered, in order, to check what was sent.
     */
    readonly requests: HttpRequest<unknown>[] = [];

    /**
     * The calendars the server has, by their paths, which a spec changes like a user does on the server.
     */
    readonly calendarPaths: Set<string>;

    private readonly baseUrl: string;

    private readonly password: string | undefined;

    private readonly unavailable: boolean;

    private stored: FakeStoredCalendarConnection | undefined;

    constructor(options: FakeCalendarConnectionBackendOptions = {}) {
        this.baseUrl = new URL(options.baseUrl ?? CALENDAR_CONNECTION_URL, document.baseURI).pathname;
        this.password = options.password;
        this.unavailable = options.unavailable ?? false;
        this.calendarPaths = new Set(options.calendarPaths ?? [CALENDAR_PATH]);
        this.stored = options.connection == undefined ? undefined : { ...options.connection, password: WEB_DAV_PASSWORD };
    }

    /**
     * Gets the connection it has now, as the api answers it.
     * @returns The connection, without its password, or undefined for none.
     */
    getConnection(): UserCalendarConnectionModel | undefined {
        return this.stored == undefined ? undefined : FakeCalendarConnectionBackend.toModel(this.stored);
    }

    /**
     * Answers a request to the routes, and changes the connection like the api would.
     * @param request - The request.
     * @returns The answer, or undefined for a request to another url.
     */
    findAnswer(request: HttpRequest<unknown>): FakeAnswer | undefined {
        const path: string = new URL(request.url, document.baseURI).pathname;
        if (path !== this.baseUrl && path !== `${this.baseUrl}/test`) {
            return undefined;
        }
        this.requests.push(request);
        if (this.unavailable) {
            return { status: 503 };
        }
        const route: string = `${request.method} ${path === this.baseUrl ? '/' : '/test'}`;
        switch (route) {
            case 'GET /': {
                return { status: 200, body: { connection: this.getConnection() ?? null } };
            }
            case 'POST /': {
                return this.create(FakeCalendarConnectionBackend.readChange(request.body));
            }
            case 'PATCH /': {
                return this.stored == undefined
                    ? this.refuseMissing()
                    : this.update(this.stored, FakeCalendarConnectionBackend.readChange(request.body));
            }
            case 'POST /test': {
                return this.stored == undefined ? this.refuseMissing() : this.save(this.stored);
            }
            case 'DELETE /': {
                if (this.stored == undefined) {
                    return this.refuseMissing();
                }
                this.stored = undefined;
                return { status: 204 };
            }
            default: {
                return FakeCalendarConnectionBackend.refuse(404, 'NotFoundError', [`There is no route ${request.method} ${path}.`]);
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

    private create(change: UserCalendarConnectionChangeModel): FakeAnswer {
        if (this.stored != undefined) {
            const paragraph: string = 'You have a calendar connection already, which you can change or remove.';
            return FakeCalendarConnectionBackend.refuse(409, 'ConflictError', [paragraph]);
        }
        // like the validation of the api, before anything is tested
        if (change.kind == undefined) {
            return FakeCalendarConnectionBackend.refuse(400, 'ValidationError', ['kind is required']);
        }
        return this.save({
            ...CALENDAR_CONNECTION,
            kind: change.kind,
            url: change.url ?? '',
            username: change.username ?? '',
            password: change.password ?? '',
            calendarPath: change.calendarPath ?? '',
            pausedAt: null,
            pauseProblem: null
        });
    }

    private update(stored: FakeStoredCalendarConnection, change: UserCalendarConnectionChangeModel): FakeAnswer {
        const changed: FakeStoredCalendarConnection = {
            ...stored,
            kind: change.kind ?? stored.kind,
            url: change.url ?? stored.url,
            username: change.username ?? stored.username,
            password: change.password ?? stored.password,
            calendarPath: change.calendarPath ?? stored.calendarPath
        };
        // like the api, it tests nothing while nothing that logs in or names the calendar changed, unless it is paused
        const changesLogin: boolean = changed.kind !== stored.kind || changed.url !== stored.url || changed.username !== stored.username
            || changed.password !== stored.password || changed.calendarPath !== stored.calendarPath;
        return changesLogin || stored.pausedAt != undefined
            ? this.save(changed)
            : { status: 200, body: FakeCalendarConnectionBackend.toModel(changed) };
    }

    // tests the connection, and stores it resumed once the test passed
    private save(connection: FakeStoredCalendarConnection): FakeAnswer {
        const refusal: FakeAnswer | undefined = this.findRefusal(connection);
        if (refusal != undefined) {
            return refusal;
        }
        this.stored = { ...connection, pausedAt: null, pauseProblem: null };
        return { status: 200, body: FakeCalendarConnectionBackend.toModel(this.stored) };
    }

    // the test of the api: the url, then the login at the server, then the calendar
    private findRefusal(connection: FakeStoredCalendarConnection): FakeAnswer | undefined {
        if (!connection.url.startsWith('https://')) {
            return FakeCalendarConnectionBackend.refuseAt('url', 'https', 'The url of a WebDAV connection needs to start with https://.');
        }
        if (this.password != undefined && connection.password !== this.password) {
            return FakeCalendarConnectionBackend
                .refuseAt('password', 'credentials', 'The WebDAV server refused the username or the password.');
        }
        return !this.calendarPaths.has(connection.calendarPath)
            ? FakeCalendarConnectionBackend.refuseAt(
                'calendarPath',
                'folder',
                `The calendarPath needs to be a calendar on the server, and the server has nothing at ${connection.calendarPath}.`
            )
            : undefined;
    }

    private refuseMissing(): FakeAnswer {
        return FakeCalendarConnectionBackend.refuse(404, 'NotFoundError', ['You have no calendar connection.']);
    }

    private static refuseAt(key: keyof UserCalendarConnectionChangeModel, code: string, message: string): FakeAnswer {
        const body: ErrorResponseBody = {
            status: 400,
            name: 'ValidationError',
            message: 'Validation failed for request body',
            paragraphs: ['Validation failed for request body', `- ${key}: ${message}`],
            problems: [{ key, code, message }]
        };
        return { status: 400, body };
    }

    private static refuse(status: number, name: string, paragraphs: string[]): FakeAnswer {
        const body: ErrorResponseBody = { status, name, message: paragraphs[0] ?? '', paragraphs };
        return { status, body };
    }

    private static toModel(connection: FakeStoredCalendarConnection): UserCalendarConnectionModel {
        const { id, userId, kind, url, username, calendarPath, pausedAt, pauseProblem } = connection;
        return { id, userId, kind, url, username, calendarPath, pausedAt, pauseProblem };
    }

    // the body as the api reads it: only the strings it takes, and a kind of the enum
    private static readChange(body: unknown): UserCalendarConnectionChangeModel {
        if (typeof body !== 'object' || body == undefined) {
            return {};
        }
        const read: (key: keyof UserCalendarConnectionChangeModel) => string | undefined = key => {
            const value: unknown = Reflect.get(body, key);
            return typeof value === 'string' ? value : undefined;
        };
        const kind: WebDavConnectionKind | undefined = Object.values(WebDavConnectionKind).find(candidate => candidate === read('kind'));
        return { kind, url: read('url'), username: read('username'), password: read('password'), calendarPath: read('calendarPath') };
    }
}