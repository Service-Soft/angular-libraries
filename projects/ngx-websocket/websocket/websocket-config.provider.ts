import { inject, InjectionToken, Provider } from '@angular/core';

import { createSocketIoClient } from './socket-io-client.function';
import { WebsocketConfig } from './websocket-config.model';

/**
 * The values of the websocket when nothing changes them.
 * @returns The default config.
 */
function getDefaultWebsocketConfig(): WebsocketConfig {
    return {
        url: undefined,
        path: '/socket.io',
        withCredentials: false,
        resolveHeaders: () => ({}),
        resolveMessageHeaders: () => ({}),
        answerTimeoutInMs: 10_000,
        maxReconnectDelayInMs: 30_000,
        createClient: createSocketIoClient
    };
}

/**
 * Where the websocket of the api is, and how the WebsocketService connects to it. Change it with
 * provideWebsocketConfig.
 */
export const WEBSOCKET_CONFIG: InjectionToken<WebsocketConfig> = new InjectionToken<WebsocketConfig>(
    'WEBSOCKET_CONFIG',
    { providedIn: 'root', factory: () => getDefaultWebsocketConfig() }
);

/**
 * Sets where the websocket of the api is, `{ url }`, and how to connect to it, like the headers of the handshake.
 * Provide it in the application config: the WebsocketService is one for the whole app. Values you leave out are taken
 * from the parent injector.
 * @param config - The values to change.
 * @returns The provider for WEBSOCKET_CONFIG.
 */
export function provideWebsocketConfig(config: Partial<WebsocketConfig>): Provider {
    return {
        provide: WEBSOCKET_CONFIG,
        useFactory: (): WebsocketConfig => {
            const parent: WebsocketConfig = inject(WEBSOCKET_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultWebsocketConfig();
            return { ...parent, ...config, url: config.url ?? parent.url };
        }
    };
}
