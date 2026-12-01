import { WebsocketClientFactory } from './websocket-client-factory.type';
import { WebsocketHeadersResolver } from './websocket-headers-resolver.type';

/**
 * Where the websocket of the api is, and how the WebsocketService connects to it.
 */
export type WebsocketConfig = {
    /**
     * The url of the api, like 'https://api.example.com'. Undefined until provideWebsocketConfig sets it, which
     * connecting needs.
     */
    url: string | undefined,
    /**
     * The path of the websocket on the server. '/socket.io' by default.
     */
    path: string,
    /**
     * Whether the browser sends its cookies with the handshake to another origin, like for a login with cookies. False
     * by default.
     */
    withCredentials: boolean,
    /**
     * The headers of the handshake, resolved again for every connection, like the access token of the user, which the
     * server logs the connection in with. None by default.
     */
    resolveHeaders: WebsocketHeadersResolver,
    /**
     * The headers of every message the app sends, like the tenant it acts in. None by default.
     */
    resolveMessageHeaders: WebsocketHeadersResolver,
    /**
     * How long send waits for the answer of the server. 10 seconds by default.
     */
    answerTimeoutInMs: number,
    /**
     * The longest wait before connecting again after the server closed or refused the connection, which doubles from
     * a second up to it. 30 seconds by default.
     */
    maxReconnectDelayInMs: number,
    /**
     * Creates the client the service talks through. One on socket.io-client by default, a fake one in tests.
     */
    createClient: WebsocketClientFactory
};
