/**
 * Resolves headers, like the authorization of the user or the tenant a message acts in. It runs in the injection
 * context of the app, like a functional interceptor, so it can `inject()` what it needs before its first `await`. A
 * header that is undefined is left out.
 */
export type WebsocketHeadersResolver = () => Record<string, string | undefined> | Promise<Record<string, string | undefined>>;
