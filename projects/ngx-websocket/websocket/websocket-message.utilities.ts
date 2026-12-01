import { WebsocketMessage } from './websocket-message.model';
import { WebsocketReplay } from './websocket-replay.model';

/**
 * Reads what the server sends, which arrives as json of any shape. Only used by the WebsocketService.
 */
export abstract class WebsocketMessageUtilities {
    /**
     * Whether a value is a message of the server.
     * @param value - What arrived.
     * @returns Whether it has the ok of a message, and a seq that is a number, if any.
     */
    static isMessage(value: unknown): value is WebsocketMessage {
        return typeof value === 'object' && value != undefined
            && (!('seq' in value) || value.seq == undefined || typeof value.seq === 'number')
            && 'ok' in value && typeof value.ok === 'boolean';
    }

    /**
     * Finds what a message says when the server can't send everything a client missed.
     * @param message - The message of that event.
     * @returns The seq to continue from, or undefined for a message without one.
     */
    static findReplay(message: WebsocketMessage): WebsocketReplay | undefined {
        const data: unknown = message.data;
        return typeof data === 'object' && data != undefined && 'seq' in data && typeof data.seq === 'number'
            ? { seq: data.seq }
            : undefined;
    }
}