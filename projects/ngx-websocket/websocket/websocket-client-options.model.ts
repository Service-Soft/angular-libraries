import { WebsocketHandshakeAuth } from './websocket-handshake-auth.model';

/**
 * What a websocket client is created with.
 */
export type WebsocketClientOptions = {
    /**
     * The url of the api, like 'https://api.example.com'.
     */
    url: string,
    /**
     * The path of the websocket on the server, like '/socket.io'.
     */
    path: string,
    /**
     * Whether the browser sends its cookies with the handshake to another origin, like for a login with cookies.
     */
    withCredentials: boolean,
    /**
     * Gets what the client sends in the `auth` of each handshake: the seq of the last stored message received as
     * `offset`, so the server sends what it missed, and the headers of the connection.
     */
    resolveAuth: () => WebsocketHandshakeAuth
};
