/**
 * What the server says when it can't send everything a client missed while it was away, like after too long: what
 * the client knows is outdated, and is to be loaded again.
 */
export type WebsocketReplay = {
    /**
     * The seq of the newest message, which the client continues from.
     */
    seq: number
};
