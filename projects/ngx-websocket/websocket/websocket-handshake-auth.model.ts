/**
 * What a connection sends in the `auth` of its handshake, which a browser sends with every connection, also one that is
 * a websocket from the start and sends no headers.
 */
export type WebsocketHandshakeAuth = {
    /**
     * The seq of the last stored message received, which asks the server for every message after it. Left out before
     * the first, which asks for nothing missed.
     */
    offset?: number,
    /**
     * The headers of the handshake, like the authorization of the user, which the server logs the connection in with.
     */
    headers: Record<string, string>
};
