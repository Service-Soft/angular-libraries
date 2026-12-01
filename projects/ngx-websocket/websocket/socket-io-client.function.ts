import { io, Socket } from 'socket.io-client';

import { WebsocketClientOptions } from './websocket-client-options.model';
import { WebsocketClient } from './websocket-client.model';

/**
 * Creates a client on socket.io-client, the default of provideWebsocketConfig. The handshake sends the headers, and
 * the auth of the options, and the server's answers are its acknowledgements.
 * @param options - The url, path and credentials of the connection, and the auth its handshake sends.
 * @returns The client, not yet connected.
 */
export function createSocketIoClient(options: WebsocketClientOptions): WebsocketClient {
    const socket: Socket = io(options.url, {
        path: options.path,
        withCredentials: options.withCredentials,
        autoConnect: false,
        // a function, so each connection, also one socket.io makes again by itself, sends the offset it reached
        auth: callback => callback(options.resolveAuth())
    });
    return {
        get active(): boolean {
            return socket.active;
        },
        on: (event, listener) => {
            socket.on(event, listener);
        },
        off: (event, listener) => {
            socket.off(event, listener);
        },
        emit: (event, message, answer) => {
            socket.emit(event, message, answer);
        },
        connect: headers => {
            // a browser sends extra headers only with the requests of long polling, which the handshake starts with
            // before it upgrades to a websocket. The auth carries them as well, for a connection without polling.
            socket.io.opts.extraHeaders = headers;
            socket.connect();
        },
        disconnect: () => {
            socket.disconnect();
        }
    };
}
