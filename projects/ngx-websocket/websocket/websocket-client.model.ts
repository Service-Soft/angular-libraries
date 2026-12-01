import { WebsocketListener } from './websocket-listener.type';

/**
 * The connection the WebsocketService talks through, like a socket of socket.io-client. It emits `connect`,
 * `disconnect` with its reason and `connect_error`, and every event the server sends.
 */
export type WebsocketClient = {
    /**
     * Whether it connects again by itself after it lost its connection. False once it was closed on purpose, by the
     * server or by disconnect, or the server refused it.
     */
    readonly active: boolean,
    /**
     * Listens to an event.
     * @param event - The name of the event, like 'connect' or one the server sends.
     * @param listener - What hears it.
     */
    on: (event: string, listener: WebsocketListener) => void,
    /**
     * Stops listening to an event.
     * @param event - The name of the event.
     * @param listener - The listener given to on.
     */
    off: (event: string, listener: WebsocketListener) => void,
    /**
     * Sends a message, and hands the answer of the server to a callback.
     * @param event - The name of the event.
     * @param message - The message.
     * @param answer - Gets the answer of the server.
     */
    emit: (event: string, message: unknown, answer: (answer: unknown) => void) => void,
    /**
     * Connects, with the headers its handshake sends.
     * @param headers - The headers, like the authorization of the user.
     */
    connect: (headers: Record<string, string>) => void,
    /**
     * Closes the connection, which it then doesn't connect again by itself.
     */
    disconnect: () => void
};