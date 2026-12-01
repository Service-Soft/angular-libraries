import { TenantWebDavConnectionModel } from 'zibri-contract';

/**
 * How a FakeWebDavConnectionsBackend answers.
 */
export type FakeWebDavConnectionsBackendOptions = {
    /**
     * The url it has the routes at, WEB_DAV_CONNECTIONS_BASE_URL by default.
     */
    baseUrl?: string,
    /**
     * The connections it starts with, WEB_DAV_CONNECTIONS by default. They log in with WEB_DAV_PASSWORD.
     */
    connections?: TenantWebDavConnectionModel[],
    /**
     * The only password the WebDAV servers accept, like WEB_DAV_PASSWORD. A test of a connection with any other is
     * refused with 400, like by a server that refused the login. Every password is accepted by default.
     */
    password?: string,
    /**
     * Where each connection is used, by its id. Deleting one of them is refused with 409, whose paragraphs name these
     * uses after the first one.
     */
    usages?: Record<string, string[]>,
    /**
     * Whether it answers every request with 503, like an api that is down.
     */
    unavailable?: boolean
};
