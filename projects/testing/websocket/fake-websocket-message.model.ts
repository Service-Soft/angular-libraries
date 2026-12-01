/**
 * A message a client sent to a fake websocket.
 */
export type FakeWebsocketMessage = {
    /**
     * Its event, like 'projects:subscribe'.
     */
    event: string,
    /**
     * What it carried, like `{ headers, body }`.
     */
    message: unknown
};
