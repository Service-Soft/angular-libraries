/**
 * A connection a client made to a fake websocket.
 */
export type FakeWebsocketHandshake = {
    /**
     * The headers of its handshake.
     */
    headers: Record<string, string>,
    /**
     * The offset it sent in its auth, or undefined for none.
     */
    offset: number | undefined,
    /**
     * The headers it sent in its auth.
     */
    authHeaders: Record<string, string>
};
