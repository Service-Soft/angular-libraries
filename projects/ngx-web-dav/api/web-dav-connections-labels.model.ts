import { WebDavConnectionKind } from 'zibri-contract';

/**
 * The texts of the WebDAV connections of the tenant, to translate them.
 */
export type WebDavConnectionsLabels = {
    /**
     * The heading of the view.
     */
    connections: string,
    /**
     * What the view says when there are no connections.
     */
    noConnections: string,
    /**
     * The name of a connection.
     */
    name: string,
    /**
     * The hint of the name.
     */
    nameHint: string,
    /**
     * What server a connection reaches.
     */
    kind: string,
    /**
     * The hint of the kind.
     */
    kindHint: string,
    /**
     * Each kind of server in words.
     */
    kinds: Record<WebDavConnectionKind, string>,
    /**
     * The url of the folder of a connection.
     */
    url: string,
    /**
     * The hint of the url.
     */
    urlHint: string,
    /**
     * The hint of the url of a connection to a Nextcloud.
     */
    nextcloudUrlHint: string,
    /**
     * The name of the user logging in.
     */
    username: string,
    /**
     * The password of the user logging in.
     */
    password: string,
    /**
     * The hint of the password.
     */
    passwordHint: string,
    /**
     * The button that opens the form adding a connection, and its heading.
     */
    add: string,
    /**
     * What shows while the api tests a connection, which may take a moment.
     */
    testing: string,
    /**
     * The question before a connection is deleted, from its name.
     */
    deleteQuestion: (name: string) => string,
    /**
     * What deleting a connection does.
     */
    deleteWarning: string
};