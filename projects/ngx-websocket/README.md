# ngx-websocket
Talks to the websocket of your api from Angular: it connects with the login and the tenant of your app, connects again when the connection is lost and is sent what it missed meanwhile, says when that isn't possible so the app loads its state again, hands over the events of the server as observables and signals, and sends messages that wait for their answer.

It speaks the protocol of the websocket of [zibri](https://www.npmjs.com/package/zibri), on [socket.io](https://socket.io), which any api can implement: see [the protocol](#the-protocol). Libraries that show live data, like [@service-soft/ngx-projects](https://www.npmjs.com/package/@service-soft/ngx-projects), build on it.

# Table of Contents
- [ngx-websocket](#ngx-websocket)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
  - [With ngx-auth](#with-ngx-auth)
- [Usage](#usage)
- [The protocol](#the-protocol)
- [Configuration](#configuration)
- [Testing](#testing)
- [License](#license)

# Requirements
Angular 22 and [socket.io-client](https://www.npmjs.com/package/socket.io-client) 4, which it connects with:

```sh
npm install @service-soft/ngx-websocket socket.io-client
```

# Setup
Give it the url of your api. The service is one for the whole app, so provide the config in the application config:

```ts
// app.config.ts
import { provideWebsocketConfig } from '@service-soft/ngx-websocket/websocket';

export const appConfig: ApplicationConfig = {
    providers: [
        provideWebsocketConfig({ url: 'https://api.example.com' })
    ]
};
```

It connects once something listens or sends, not when the app starts.

## With ngx-auth
The handshake logs the connection in for what it receives, with the headers of `resolveHeaders`. Every message it sends is checked on its own, like a request, so the headers of `resolveMessageHeaders` carry the credential as well, and the tenant the message acts in. Both run in the injection context of your app, like a functional interceptor, so they `inject()` what they need before their first `await`. With [@service-soft/ngx-auth](https://www.npmjs.com/package/@service-soft/ngx-auth):

```ts
import { AuthService } from '@service-soft/ngx-auth/auth';
import { provideWebsocketConfig } from '@service-soft/ngx-websocket/websocket';

provideWebsocketConfig({
    url: 'https://api.example.com',
    // the access token of a login with tokens, refreshed when it runs out soon
    resolveHeaders: async () => {
        const accessToken: string | undefined = await inject(AuthService).resolveAccessToken();
        return accessToken == undefined ? {} : { Authorization: `Bearer ${accessToken}` };
    },
    resolveMessageHeaders: async () => {
        const authService: AuthService = inject(AuthService);
        const accessToken: string | undefined = await authService.resolveAccessToken();
        return {
            Authorization: accessToken == undefined ? undefined : `Bearer ${accessToken}`,
            'x-tenant-id': authService.activeTenantId()
        };
    },
    // a login with cookies sends them with the handshake instead
    withCredentials: true
})
```

A header that is `undefined` is left out. The headers are resolved again for every connection, so one made after the access token ran out sends the refreshed one. ngx-websocket doesn't depend on ngx-auth: any function that answers headers works.

A browser sends headers of its own only with the requests of long polling, which socket.io starts every connection with before it upgrades to a websocket, so the handshake sends them in its `auth` as well, which a connection that is a websocket from the start sends too. Tokens bound to a key of the browser (DPoP) prove every request with its method and url, which a connection can't, so use a login with cookies or plain tokens for the websocket.

# Usage
```ts
import { WebsocketService } from '@service-soft/ngx-websocket/websocket';

const websocket: WebsocketService = inject(WebsocketService);

// the data of each message of an event
websocket.listen<ChatMessage>('chat message').subscribe(message => …);

// the data of the last one, as a signal, for as long as the component lives
protected readonly lastMessage: Signal<ChatMessage | undefined> = inject(WebsocketService).latest<ChatMessage>('chat message');

// a message that waits for the answer of the server
const subscription: BoardSubscription = await websocket.send<BoardSubscription>('projects:subscribe', { projectId });
```

| Member | What it does |
|---|---|
| `listen(event)` | An observable of the data of each message of the event. A message the server marks as not ok is left out |
| `latest(event)` | A signal of the data of the last message of the event, undefined before the first. Call it in an injection context |
| `send(event, body)` | Sends `{ headers, body }` and resolves the data of the answer. Rejects with a `WebsocketAnswerError` with the `status` and the `error` of a refusal, like `404`, or with no status when the server didn't answer in time |
| `connected` | A signal of whether the service is connected right now |
| `reconnected` | Emits each time the service connected again after it lost the connection, once the server sent what it missed |
| `replayIncomplete` | Emits when the server couldn't send everything the service missed: what the app shows is outdated, load it again |
| `disconnect()` | Closes the connection, like after a logout. Listening or sending again connects again |

A connection the network lost is made again by socket.io. One the server closed, like when the login ended or its access token ran out, or one it refused, is made again by the service, with the headers resolved again, after a second, then two, four and so on up to `maxReconnectDelayInMs`.

# The protocol
What the service expects of the server, which zibri's websocket does:

- **Handshake**: the headers of `resolveHeaders`, and `auth: { offset, headers }`: the `seq` of the last stored message the service received, which asks the server for every message after it, and the same headers again. The first connection sends no offset and is sent nothing it missed.
- **Messages of the server**: an event whose message is `{ seq, ok, status, data, error }`. `seq` is one higher than the message stored before it. A message the server doesn't store, like an answer, has no `seq`, and leaves the offset where it is.
- **Messages of the client**: `{ headers, body }`, with an acknowledgement the server answers with a message like the above: `data` while `ok`, else the `status` and the `error`.
- **A replay that isn't possible**, like after too long offline: the event `ws:replay-incomplete`, whose `data` is `{ seq }`. The service continues from that seq and emits `replayIncomplete`.

# Configuration
```ts
provideWebsocketConfig({ url: 'https://api.example.com', path: '/live', answerTimeoutInMs: 5000 })
```

| Value | What it is | Default |
|---|---|---|
| `url` | The url of your api | required |
| `path` | The path of the websocket on the server | `'/socket.io'` |
| `withCredentials` | Whether the browser sends its cookies with the handshake to another origin | `false` |
| `resolveHeaders` | The headers of the handshake, resolved for every connection | none |
| `resolveMessageHeaders` | The headers of every message sent | none |
| `answerTimeoutInMs` | How long `send` waits for the answer | `10000` |
| `maxReconnectDelayInMs` | The longest wait before connecting again after the server closed or refused the connection | `30000` |
| `createClient` | Creates the client the service talks through, a `WebsocketClient` | one on socket.io-client |

# Testing
`createClient` takes a client of your own, like a fake server in a test: it implements `WebsocketClient`, which listens with `on` and `off`, sends with `emit` and an answer callback, connects with the headers of the handshake, reads the `auth` to send, a `WebsocketHandshakeAuth`, from the `resolveAuth` of the `WebsocketClientOptions` it was created with, and emits `connect`, `disconnect` and `connect_error` like a socket of socket.io-client.

```ts
TestBed.configureTestingModule({
    providers: [provideWebsocketConfig({ url: '/', createClient: options => myFakeServer.connect(options) })]
});
```

# License
MIT
