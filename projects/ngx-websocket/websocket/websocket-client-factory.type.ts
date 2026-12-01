import { WebsocketClientOptions } from './websocket-client-options.model';
import { WebsocketClient } from './websocket-client.model';

/**
 * Creates the client the WebsocketService talks through, not yet connected.
 */
export type WebsocketClientFactory = (options: WebsocketClientOptions) => WebsocketClient;
