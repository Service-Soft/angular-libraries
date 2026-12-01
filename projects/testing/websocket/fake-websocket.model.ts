import { FakeWebsocketAnswer } from './fake-websocket-answer.model';
import { FakeWebsocketHandshake } from './fake-websocket-handshake.model';
import { FakeWebsocketMessage } from './fake-websocket-message.model';

/**
 * Hears an event of the fake websocket.
 */
type FakeWebsocketListener = (...args: unknown[]) => void;

/**
 * What a connection sends in the auth of its handshake.
 */
type FakeWebsocketAuth = {
    /**
     * The offset, if any.
     */
    offset?: number,
    /**
     * The headers.
     */
    headers: Record<string, string>
};

/**
 * What a client is created with, of which the fake reads the auth.
 */
type FakeWebsocketOptions = {
    /**
     * Gets the auth a connection sends.
     */
    resolveAuth: () => FakeWebsocketAuth
};

/**
 * A message the fake keeps, to send it again to a client that connects with an offset before it.
 */
type FakeWebsocketStoredMessage = {
    /**
     * Its event.
     */
    event: string,
    /**
     * What it is sent as.
     */
    message: object
};

/**
 * A message sent while the fake wasn't connected, which it handles once it is.
 */
type FakeWebsocketPendingMessage = FakeWebsocketMessage & {
    /**
     * Gets the answer.
     */
    answer: (answer: unknown) => void
};

/**
 * A websocket server and its client in one, for specs and stories without a server: the client the WebsocketService of
 * ngx-websocket talks through, `provideWebsocketConfig({ url: '/', createClient: fake.createClient })`, and the server
 * a test drives, which answers messages, pushes events with a seq, and loses, closes or refuses the connection. It
 * speaks the protocol of zibri's websocket: messages are `{ seq, ok, status, data }`, without a seq for one that isn't
 * stored, like an answer, and a client that connects with an offset gets what it missed, or `ws:replay-incomplete`.
 */
export class FakeWebsocket {
    /**
     * Every message a client sent, in order.
     */
    readonly sent: FakeWebsocketMessage[] = [];

    /**
     * Every connection a client made: the headers of its handshake, and the offset and headers of its auth.
     */
    readonly handshakes: FakeWebsocketHandshake[] = [];

    /**
     * Whether the server refuses the next connections, like a login that ended.
     */
    refusesConnections: boolean = false;

    /**
     * Whether the server can't send what a connecting client missed, and sends `ws:replay-incomplete` instead.
     */
    replaysIncompletely: boolean = false;

    /**
     * Whether the client connects again by itself, as socket.io-client does after the network dropped it.
     */
    active: boolean = false;

    /**
     * Whether the client is connected.
     */
    connected: boolean = false;

    private options: FakeWebsocketOptions | undefined;

    private headers: Record<string, string> = {};

    private seq: number = 0;

    private readonly listeners: Map<string, Set<FakeWebsocketListener>> = new Map();

    private readonly answers: Map<string, (body: unknown) => FakeWebsocketAnswer> = new Map();

    private readonly stored: FakeWebsocketStoredMessage[] = [];

    private readonly pending: FakeWebsocketPendingMessage[] = [];

    /**
     * Creates the client of the fake, the createClient of provideWebsocketConfig.
     * @param options - What the client is created with.
     * @returns The fake.
     */
    readonly createClient: (options: FakeWebsocketOptions) => this = options => {
        this.options = options;
        return this;
    };

    /**
     * Listens to an event, like a socket of socket.io-client.
     * @param event - The event.
     * @param listener - What hears it.
     */
    on(event: string, listener: FakeWebsocketListener): void {
        const listeners: Set<FakeWebsocketListener> = this.listeners.get(event) ?? new Set();
        listeners.add(listener);
        this.listeners.set(event, listeners);
    }

    /**
     * Stops listening to an event.
     * @param event - The event.
     * @param listener - The listener given to on.
     */
    off(event: string, listener: FakeWebsocketListener): void {
        this.listeners.get(event)?.delete(listener);
    }

    /**
     * Sends a message to the server, which answers it once connected.
     * @param event - The event.
     * @param message - What it carries.
     * @param answer - Gets the answer.
     */
    emit(event: string, message: unknown, answer: (answer: unknown) => void): void {
        this.sent.push({ event, message });
        if (this.connected) {
            this.respond({ event, message, answer });
            return;
        }
        this.pending.push({ event, message, answer });
    }

    /**
     * Connects with the headers of a handshake, right after the current task.
     * @param headers - The headers.
     */
    connect(headers: Record<string, string>): void {
        this.headers = headers;
        this.active = true;
        queueMicrotask(() => this.open());
    }

    /**
     * Closes the connection from the client.
     */
    disconnect(): void {
        this.active = false;
        if (this.connected) {
            this.connected = false;
            this.fire('disconnect', 'io client disconnect');
        }
    }

    /**
     * Answers each message of an event, like a route of the server.
     * @param event - The event, like 'projects:subscribe'.
     * @param handle - Gets the body of a message and returns the answer.
     */
    answer(event: string, handle: (body: unknown) => FakeWebsocketAnswer): void {
        this.answers.set(event, handle);
    }

    /**
     * Pushes an event to the client, stored with the next seq for a client that connects again.
     * @param event - The event, like 'zi.projects.board'.
     * @param data - What it carries.
     */
    push(event: string, data: unknown): void {
        const message: object = { seq: ++this.seq, ok: true, status: 200, event, data };
        this.stored.push({ event, message });
        if (this.connected) {
            this.fire(event, message);
        }
    }

    /**
     * Pushes an event to the client that no server stores, like one sent with `persist: false`: it has no seq, and a
     * client that connects again isn't sent it.
     * @param event - The event.
     * @param data - What it carries.
     */
    pushNotStored(event: string, data: unknown): void {
        if (this.connected) {
            this.fire(event, { ok: true, status: 200, event, data });
        }
    }

    /**
     * Loses the connection, like the network does. The client is still active, and connects again with restore.
     */
    drop(): void {
        this.connected = false;
        this.fire('disconnect', 'transport close');
    }

    /**
     * Connects again after drop, as socket.io-client does by itself, with the headers it had.
     */
    restore(): void {
        queueMicrotask(() => this.open());
    }

    /**
     * Closes the connection from the server, like when the access token of the login ran out. The client doesn't
     * connect again by itself.
     */
    close(): void {
        this.active = false;
        this.connected = false;
        this.fire('disconnect', 'io server disconnect');
    }

    private open(): void {
        if (!this.active || this.connected) {
            return;
        }
        const auth: FakeWebsocketAuth | undefined = this.options?.resolveAuth();
        const offset: number | undefined = auth?.offset;
        this.handshakes.push({ headers: this.headers, offset, authHeaders: auth?.headers ?? {} });
        if (this.refusesConnections) {
            this.active = false;
            this.fire('connect_error', new Error('The server refused the connection.'));
            return;
        }
        this.connected = true;
        this.fire('connect');
        if (offset != undefined && this.replaysIncompletely) {
            this.fire('ws:replay-incomplete', { ok: true, status: 200, event: 'ws:replay-incomplete', data: { seq: this.seq } });
        }
        else if (offset != undefined) {
            for (const stored of this.stored.slice(offset)) {
                this.fire(stored.event, stored.message);
            }
        }
        for (const pending of this.pending.splice(0)) {
            this.respond(pending);
        }
    }

    private respond(pending: FakeWebsocketPendingMessage): void {
        const handle: ((body: unknown) => FakeWebsocketAnswer) | undefined = this.answers.get(pending.event);
        const body: unknown = typeof pending.message === 'object' && pending.message != undefined && 'body' in pending.message
            ? pending.message.body
            : undefined;
        const answer: FakeWebsocketAnswer = handle?.(body)
            ?? { status: 404, error: { status: 404, message: `There is no event ${pending.event}.` } };
        const status: number = answer.status ?? 200;
        // an answer is stored by no server, so it has no seq
        pending.answer(status < 400
            ? { ok: true, status, data: answer.data }
            : { ok: false, status, error: answer.error });
    }

    private fire(event: string, ...args: unknown[]): void {
        for (const listener of this.listeners.get(event) ?? []) {
            listener(...args);
        }
    }
}