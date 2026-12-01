/**
 * A message the server sends, as it arrives: an event it pushes, or the answer to a message of the client.
 */
export type WebsocketMessage = {
    /**
     * Its number, one higher than the message stored before it, which the client sends back as its offset when it
     * connects again. Undefined for a message the server doesn't store, like an answer, which it doesn't send again.
     */
    seq?: number,
    /**
     * Whether it carries data, or the error of a message the server refused.
     */
    ok: boolean,
    /**
     * Its http status, like 404 for a refused message about something that isn't there.
     */
    status?: number,
    /**
     * What it carries, while it is ok.
     */
    data?: unknown,
    /**
     * The error, while it isn't ok, like the json of an error response.
     */
    error?: unknown
};
