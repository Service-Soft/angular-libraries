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
     * What screen readers read while the connections load.
     */
    loading: string,
    /**
     * What the view says when the connections couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * What the view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string,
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
     * What the kind shows while none is chosen.
     */
    chooseKind: string,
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
     * The new password of a connection.
     */
    newPassword: string,
    /**
     * The button that opens the form adding a connection, and its heading.
     */
    add: string,
    /**
     * The button that opens the form changing a connection.
     */
    edit: string,
    /**
     * The button that opens the form changing the password of a connection.
     */
    changePassword: string,
    /**
     * The button that deletes a connection.
     */
    delete: string,
    /**
     * The button that saves a form.
     */
    save: string,
    /**
     * The button that closes a form or the question without doing anything.
     */
    cancel: string,
    /**
     * What shows while the api tests a connection, which may take a moment.
     */
    testing: string,
    /**
     * What screen readers hear once a connection was added, from its name.
     */
    added: (name: string) => string,
    /**
     * What screen readers hear once a connection was changed, from its name.
     */
    saved: (name: string) => string,
    /**
     * What screen readers hear once the password of a connection was changed, from its name.
     */
    passwordChanged: (name: string) => string,
    /**
     * What screen readers hear once a connection was deleted, from its name.
     */
    deleted: (name: string) => string,
    /**
     * The question before a connection is deleted, from its name.
     */
    deleteQuestion: (name: string) => string,
    /**
     * What deleting a connection does.
     */
    deleteWarning: string
};
