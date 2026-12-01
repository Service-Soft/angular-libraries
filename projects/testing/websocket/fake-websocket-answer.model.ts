/**
 * What a fake websocket answers a message with: data, or the status and error of a refusal.
 */
export type FakeWebsocketAnswer = {
    /**
     * From 400 on, the message is refused with it. 200 by default.
     */
    status?: number,
    /**
     * The data of the answer.
     */
    data?: unknown,
    /**
     * The error of a refusal, like the json of an error response.
     */
    error?: unknown
};
