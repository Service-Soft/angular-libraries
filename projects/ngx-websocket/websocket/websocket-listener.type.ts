/**
 * Hears an event of a websocket client, with what it carries, like a message or the reason of a disconnect.
 */
export type WebsocketListener = (...args: unknown[]) => void;
