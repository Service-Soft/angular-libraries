import { DestroyRef, inject, Injector, runInInjectionContext, Service, Signal, signal, WritableSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, Subject } from 'rxjs';

import { WebsocketAnswerError } from './websocket-answer.error';
import { WebsocketClient } from './websocket-client.model';
import { WebsocketConfig } from './websocket-config.model';
import { WEBSOCKET_CONFIG } from './websocket-config.provider';
import { WebsocketHeadersResolver } from './websocket-headers-resolver.type';
import { WebsocketListener } from './websocket-listener.type';
import { WebsocketMessageUtilities } from './websocket-message.utilities';
import { WebsocketReplay } from './websocket-replay.model';

/**
 * The event the server sends instead of the messages a client missed, when it can't send them all.
 */
const REPLAY_INCOMPLETE_EVENT: string = 'ws:replay-incomplete';

/**
 * The first wait before connecting again after the server closed or refused the connection, which doubles each time.
 */
const FIRST_RECONNECT_DELAY_IN_MS: number = 1000;

/**
 * Talks to the websocket of the api of provideWebsocketConfig, in the protocol of zibri's websocket, which any api can
 * implement: it connects with the headers of the config, in the handshake and in its auth, and the seq of the last
 * stored message it received as `offset`, so the server sends what it missed, hears the events the server sends, and sends messages as
 * `{ headers, body }`, whose answer it waits for. It connects once something listens or sends, and again when the
 * connection is lost, with the headers resolved again, like a refreshed access token. When the server can't send
 * everything it missed, `replayIncomplete` emits, and what the app knows is to be loaded again.
 */
@Service()
export class WebsocketService {
    private readonly config: WebsocketConfig = inject(WEBSOCKET_CONFIG);

    private readonly injector: Injector = inject(Injector);

    private readonly connectedSignal: WritableSignal<boolean> = signal(false);

    private readonly replaySubject: Subject<WebsocketReplay> = new Subject();

    private readonly reconnectSubject: Subject<void> = new Subject();

    /**
     * Whether the service is connected right now.
     */
    readonly connected: Signal<boolean> = this.connectedSignal.asReadonly();

    /**
     * Emits when the server couldn't send everything the service missed while it was away, like after a long time
     * offline: what the app shows from earlier messages is outdated, and to be loaded again.
     */
    readonly replayIncomplete: Observable<WebsocketReplay> = this.replaySubject.asObservable();

    /**
     * Emits each time the service connected again after it lost the connection. The server has sent what it missed by
     * then, or `replayIncomplete` emits.
     */
    readonly reconnected: Observable<void> = this.reconnectSubject.asObservable();

    private client: WebsocketClient | undefined;

    // the seq of the newest stored message received, the offset of the next connection
    private lastSeq: number | undefined;

    // the headers the last connection was opened with, which its auth carries as well
    private handshakeHeaders: Record<string, string> = {};

    private wasConnected: boolean = false;

    private closed: boolean = false;

    private reconnectAttempts: number = 0;

    private reconnectTimeout: ReturnType<typeof setTimeout> | undefined;

    constructor() {
        inject(DestroyRef).onDestroy(() => this.disconnect());
    }

    /**
     * Listens to an event the server sends, connecting first if the service isn't yet. A message the server marks as
     * not ok is left out.
     * @param event - The name of the event, like 'zi.projects.board'.
     * @returns The data of each message of the event.
     */
    listen<T>(event: string): Observable<T> {
        return new Observable<T>(subscriber => {
            const listener: WebsocketListener = message => {
                if (!WebsocketMessageUtilities.isMessage(message)) {
                    return;
                }
                // a message the server doesn't store has no seq, as it isn't sent again, and leaves the offset as it is
                if (message.seq != undefined) {
                    this.lastSeq = Math.max(this.lastSeq ?? 0, message.seq);
                }
                if (message.ok) {
                    // the shape of what an event carries is what the caller says it is, like the body of HttpClient.get
                    subscriber.next(message.data as T);
                }
            };
            const client: WebsocketClient = this.resolveClient();
            client.on(event, listener);
            return () => client.off(event, listener);
        });
    }

    /**
     * The data of the last message of an event, for as long as the component or service it is called in lives. Call it
     * in an injection context, like for a field.
     * @param event - The name of the event.
     * @returns The data, undefined before the first message.
     */
    latest<T>(event: string): Signal<T | undefined> {
        return toSignal(this.listen<T>(event));
    }

    /**
     * Sends a message, with the headers of resolveMessageHeaders, and waits for the answer of the server. Rejects with
     * a WebsocketAnswerError when the server refuses it, like with 404 for something that isn't there, or doesn't
     * answer in time.
     * @param event - The name of the event, like 'projects:subscribe'.
     * @param body - What it carries.
     * @returns The data of the answer.
     */
    async send<T>(event: string, body: unknown): Promise<T> {
        const client: WebsocketClient = this.resolveClient();
        const headers: Record<string, string> = await this.resolveHeaders(this.config.resolveMessageHeaders);
        return await new Promise<T>((resolve, reject) => {
            const timeout: ReturnType<typeof setTimeout> = setTimeout(
                () => reject(new WebsocketAnswerError(event, undefined, undefined)),
                this.config.answerTimeoutInMs
            );
            client.emit(event, { headers, body }, answer => {
                clearTimeout(timeout);
                if (!WebsocketMessageUtilities.isMessage(answer)) {
                    reject(new WebsocketAnswerError(event, 500, answer));
                    return;
                }
                if (answer.ok) {
                    // like listen, the caller says what the answer is
                    resolve(answer.data as T);
                    return;
                }
                reject(new WebsocketAnswerError(event, answer.status ?? 500, answer.error));
            });
        });
    }

    /**
     * Closes the connection, like after the user logged out. Listening or sending again connects again.
     */
    disconnect(): void {
        this.closed = true;
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = undefined;
        this.client?.disconnect();
        this.connectedSignal.set(false);
    }

    private resolveClient(): WebsocketClient {
        if (this.client == undefined) {
            this.client = this.createClient();
            this.closed = false;
            void this.open();
        }
        else if (this.closed) {
            this.closed = false;
            void this.open();
        }
        return this.client;
    }

    private createClient(): WebsocketClient {
        const url: string | undefined = this.config.url;
        if (url == undefined) {
            throw new Error(
                'The WebsocketService needs the url of your api. Add provideWebsocketConfig({ url }) to the providers of your app.'
            );
        }
        const client: WebsocketClient = this.config.createClient({
            url,
            path: this.config.path,
            withCredentials: this.config.withCredentials,
            resolveAuth: () => this.lastSeq == undefined
                ? { headers: this.handshakeHeaders }
                : { offset: this.lastSeq, headers: this.handshakeHeaders }
        });
        client.on('connect', () => {
            this.connectedSignal.set(true);
            this.reconnectAttempts = 0;
            if (this.wasConnected) {
                this.reconnectSubject.next();
            }
            this.wasConnected = true;
        });
        // a connection the server closed or refused is not made again by the client, like one whose access token ran
        // out. It is made again here, with the headers resolved again. One the network lost, the client makes itself.
        client.on('disconnect', () => {
            this.connectedSignal.set(false);
            this.scheduleReconnect(client);
        });
        client.on('connect_error', () => this.scheduleReconnect(client));
        client.on(REPLAY_INCOMPLETE_EVENT, message => {
            const replay: WebsocketReplay | undefined = WebsocketMessageUtilities.isMessage(message)
                ? WebsocketMessageUtilities.findReplay(message)
                : undefined;
            if (replay != undefined) {
                this.lastSeq = replay.seq;
                this.replaySubject.next(replay);
            }
        });
        return client;
    }

    private async open(): Promise<void> {
        try {
            const headers: Record<string, string> = await this.resolveHeaders(this.config.resolveHeaders);
            if (!this.closed) {
                this.handshakeHeaders = headers;
                this.client?.connect(headers);
            }
        }
        // headers that couldn't be resolved, like a token whose refresh failed while offline, are tried again later
        catch {
            if (this.client != undefined) {
                this.scheduleReconnect(this.client);
            }
        }
    }

    private scheduleReconnect(client: WebsocketClient): void {
        if (this.closed || client.active || this.reconnectTimeout != undefined) {
            return;
        }
        const delay: number = Math.min(FIRST_RECONNECT_DELAY_IN_MS * (2 ** this.reconnectAttempts), this.config.maxReconnectDelayInMs);
        this.reconnectAttempts++;
        this.reconnectTimeout = setTimeout(() => {
            this.reconnectTimeout = undefined;
            void this.open();
        }, delay);
    }

    private async resolveHeaders(resolver: WebsocketHeadersResolver): Promise<Record<string, string>> {
        const headers: Record<string, string | undefined> = await runInInjectionContext(this.injector, resolver);
        return Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] != undefined));
    }
}