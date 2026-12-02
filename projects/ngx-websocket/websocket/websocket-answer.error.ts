/**
 * A message the server refused, or didn't answer in time.
 */
export class WebsocketAnswerError extends Error {
    /**
     * The event of the message.
     */
    readonly event: string;

    /**
     * The http status of the refusal, like 403 or 404, or undefined for a message that wasn't answered in time.
     */
    readonly status: number | undefined;

    /**
     * The error the server answered with, like the json of an error response, or undefined.
     */
    readonly error: unknown;

    /**
     * Creates the error of a refused message.
     * @param event - The event of the message.
     * @param status - The http status of the refusal, or undefined for one that wasn't answered in time.
     * @param error - The error the server answered with.
     * @param options - The options of the error, like its cause.
     */
    constructor(event: string, status: number | undefined, error: unknown, options?: ErrorOptions) {
        super(
            status == undefined
                ? `The websocket message "${event}" wasn't answered in time.`
                : `The websocket message "${event}" was refused with ${status}.`,
            options
        );
        this.name = 'WebsocketAnswerError';
        this.event = event;
        this.status = status;
        this.error = error;
    }
}