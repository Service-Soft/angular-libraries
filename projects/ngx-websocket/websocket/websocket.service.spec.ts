import { inject, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FakeWebsocket } from 'testing/websocket';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { WebsocketAnswerError } from './websocket-answer.error';
import { WebsocketClientOptions } from './websocket-client-options.model';
import { provideWebsocketConfig } from './websocket-config.provider';
import { WebsocketReplay } from './websocket-replay.model';
import { WebsocketService } from './websocket.service';

// what the app would inject in its resolvers, like the AuthService of ngx-auth
const ACCESS_TOKEN: InjectionToken<() => string> = new InjectionToken('ACCESS_TOKEN');
const TENANT_ID: string = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';

let fake: FakeWebsocket;
let token: string;
let created: WebsocketClientOptions[];

/**
 * Lets the microtasks and timers of a connection run.
 */
async function settle(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
}

describe('WebsocketService', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        fake = new FakeWebsocket();
        token = 'first';
        created = [];
        TestBed.configureTestingModule({
            providers: [
                { provide: ACCESS_TOKEN, useValue: () => token },
                provideWebsocketConfig({
                    url: 'https://api.example.com',
                    withCredentials: true,
                    // inject works before the first await, as the service runs it in the injection context of the app
                    resolveHeaders: async () => {
                        const resolveToken: () => string = inject(ACCESS_TOKEN);
                        return await Promise.resolve({ Authorization: `Bearer ${resolveToken()}` });
                    },
                    resolveMessageHeaders: () => ({ 'x-tenant-id': TENANT_ID, 'x-empty': undefined }),
                    createClient: options => {
                        created.push(options);
                        return fake.createClient(options);
                    }
                })
            ]
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('connects once something listens, with the headers of the handshake in its auth too, and without an offset at first', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        expect(created).toEqual([]);

        service.listen('chat').subscribe();
        await settle();

        expect(created.map(({ url, path, withCredentials }) => ({ url, path, withCredentials })))
            .toEqual([{ url: 'https://api.example.com', path: '/socket.io', withCredentials: true }]);
        expect(fake.handshakes).toEqual([{ headers: { Authorization: 'Bearer first' }, offset: undefined, authHeaders: { Authorization: 'Bearer first' } }]);
        expect(service.connected()).toBe(true);
    });

    test('sends the headers resolved again in the auth of a connection made again', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        service.listen('board').subscribe();
        await settle();
        fake.push('board', 'first');

        token = 'refreshed';
        fake.close();
        await vi.advanceTimersByTimeAsync(1000);

        expect(fake.handshakes.map(handshake => handshake.authHeaders)).toEqual([{ Authorization: 'Bearer first' }, { Authorization: 'Bearer refreshed' }]);
        expect(created[0]?.resolveAuth()).toEqual({ offset: 1, headers: { Authorization: 'Bearer refreshed' } });
    });

    // a message the server doesn't store, like the answer to a message, isn't sent again and says nothing about how far
    // the service got: taken for its offset, a seq of such a message asked for everything kept, or skipped messages
    test('moves its offset by the messages the server stores alone', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        const received: unknown[] = [];
        service.listen('board').subscribe(data => received.push(data));
        fake.answer('ping', () => ({ data: 'pong' }));
        await settle();
        fake.pushNotStored('board', 'not stored');
        expect(await service.send('ping', {})).toBe('pong');

        fake.drop();
        fake.restore();
        await settle();
        fake.push('board', 'stored');
        fake.pushNotStored('board', 'not stored again');
        fake.drop();
        fake.push('board', 'missed');
        fake.restore();
        await settle();

        expect(fake.handshakes.map(handshake => handshake.offset)).toEqual([undefined, undefined, 1]);
        expect(received).toEqual(['not stored', 'stored', 'not stored again', 'missed']);
    });

    test('hands over the data of each message of an event, and of no other', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        const received: unknown[] = [];
        service.listen('chat').subscribe(data => received.push(data));
        await settle();

        fake.push('chat', { text: 'Hello' });
        fake.push('other', { text: 'Elsewhere' });
        fake.push('chat', { text: 'Again' });

        expect(received).toEqual([{ text: 'Hello' }, { text: 'Again' }]);
    });

    test('sends a message with the headers of messages and the body, and resolves the data of the answer', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        fake.answer('projects:subscribe', body => ({ data: body }));

        const answer: unknown = await service.send('projects:subscribe', { projectId: 'p1' });

        expect(answer).toEqual({ projectId: 'p1' });
        expect(fake.sent).toEqual([
            {
                event: 'projects:subscribe',
                message: { headers: { 'x-tenant-id': TENANT_ID }, body: { projectId: 'p1' } }
            }
        ]);
    });

    test('rejects a refused message with its status and error, and one without an answer in time', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        fake.answer('projects:subscribe', () => ({ status: 404, error: { message: 'The project was not found.' } }));

        const refusal: unknown = await service.send('projects:subscribe', { projectId: 'p1' }).catch((error: unknown) => error);
        expect(refusal).toBeInstanceOf(WebsocketAnswerError);
        expect(refusal).toMatchObject({ event: 'projects:subscribe', status: 404, error: { message: 'The project was not found.' } });

        fake.drop();
        const late: Promise<void> = expect(service.send('projects:subscribe', { projectId: 'p1' })).rejects
            .toMatchObject({ status: undefined, message: 'The websocket message "projects:subscribe" wasn\'t answered in time.' });
        await vi.advanceTimersByTimeAsync(10_000);
        await late;
    });

    test('connects again with the seq of the last message as its offset, and gets what it missed', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        const received: unknown[] = [];
        let reconnects: number = 0;
        service.reconnected.subscribe(() => reconnects++);
        service.listen('board').subscribe(data => received.push(data));
        await settle();
        fake.push('board', 'first');
        fake.push('board', 'second');

        fake.drop();
        expect(service.connected()).toBe(false);
        fake.push('board', 'missed');
        fake.restore();
        await settle();

        expect(fake.handshakes.map(handshake => handshake.offset)).toEqual([undefined, 2]);
        expect(received).toEqual(['first', 'second', 'missed']);
        expect(reconnects).toBe(1);
        expect(service.connected()).toBe(true);
    });

    test('says that state is to be loaded again when the server can\'t send what was missed, and continues from its seq', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        const replays: WebsocketReplay[] = [];
        service.replayIncomplete.subscribe(replay => replays.push(replay));
        service.listen('board').subscribe();
        await settle();
        fake.push('board', 'first');

        fake.drop();
        fake.push('board', 'lost');
        fake.push('board', 'lost too');
        fake.replaysIncompletely = true;
        fake.restore();
        await settle();
        expect(replays).toEqual([{ seq: 3 }]);

        fake.replaysIncompletely = false;
        fake.drop();
        fake.restore();
        await settle();
        expect(fake.handshakes.map(handshake => handshake.offset)).toEqual([undefined, 1, 3]);
    });

    test('connects again with the headers resolved again after the server closed or refused the connection', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        service.listen('board').subscribe();
        await settle();

        token = 'refreshed';
        fake.refusesConnections = true;
        fake.close();
        await vi.advanceTimersByTimeAsync(1000);
        expect(fake.handshakes.map(handshake => handshake.headers['Authorization'])).toEqual(['Bearer first', 'Bearer refreshed']);
        expect(service.connected()).toBe(false);

        // the wait doubles after each refusal
        fake.refusesConnections = false;
        await vi.advanceTimersByTimeAsync(1999);
        expect(fake.handshakes).toHaveLength(2);
        await vi.advanceTimersByTimeAsync(1);
        expect(fake.handshakes).toHaveLength(3);
        expect(service.connected()).toBe(true);
    });

    test('stays away after disconnect, and connects again once something sends', async () => {
        const service: WebsocketService = TestBed.inject(WebsocketService);
        service.listen('board').subscribe();
        await settle();

        service.disconnect();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(fake.handshakes).toHaveLength(1);
        expect(service.connected()).toBe(false);

        fake.answer('ping', () => ({ data: 'pong' }));
        expect(await service.send('ping', {})).toBe('pong');
        expect(fake.handshakes).toHaveLength(2);
    });

    test('needs the url of the api', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [provideWebsocketConfig({ createClient: fake.createClient })] });

        let failure: unknown;
        TestBed.inject(WebsocketService).listen('board')
            .subscribe({ error: (error: unknown) => failure = error });

        expect(failure).toBeInstanceOf(Error);
        expect(String(failure)).toContain('provideWebsocketConfig({ url })');
    });
});