import { S3AddressingStyle } from 'zibri-contract';

import { SftpLogin } from './sftp-login.type';

/**
 * The texts of the storage the tenant keeps its backups on, to translate them.
 */
export type TenantTransportsLabels = {
    /**
     * The heading of the view.
     */
    transports: string,
    /**
     * What screen readers read while the storage loads.
     */
    loading: string,
    /**
     * What the view says when the storage couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * What the view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string,
    /**
     * What the view says when there is no storage.
     */
    noTransports: string,
    /**
     * The name of a storage.
     */
    name: string,
    /**
     * The hint of the name.
     */
    nameHint: string,
    /**
     * What kind of storage it is.
     */
    kind: string,
    /**
     * What the kind shows while none is chosen.
     */
    chooseKind: string,
    /**
     * Each kind the view knows in words, by its name, like `s3`. A kind without a text shows its name.
     */
    kinds: Record<string, string>,
    /**
     * The address of the storage of a bucket.
     */
    endpoint: string,
    /**
     * The hint of the endpoint.
     */
    endpointHint: string,
    /**
     * The bucket.
     */
    bucket: string,
    /**
     * The region of the bucket.
     */
    region: string,
    /**
     * The hint of the region.
     */
    regionHint: string,
    /**
     * The id of the access key of a bucket.
     */
    accessKeyId: string,
    /**
     * The secret of the access key.
     */
    secretAccessKey: string,
    /**
     * The new secret of the access key, in the form changing a bucket.
     */
    newSecretAccessKey: string,
    /**
     * The folder in the bucket the backups go below.
     */
    prefix: string,
    /**
     * The hint of the folder in the bucket.
     */
    prefixHint: string,
    /**
     * What shows for a bucket whose backups go to its top.
     */
    topOfBucket: string,
    /**
     * Where the requests name the bucket.
     */
    addressingStyle: string,
    /**
     * Each place the requests name the bucket in, in words.
     */
    addressingStyles: Record<S3AddressingStyle, string>,
    /**
     * The host of an SFTP server.
     */
    host: string,
    /**
     * The port of the server.
     */
    port: string,
    /**
     * The hint of the port.
     */
    portHint: string,
    /**
     * What shows for a server without a port of its own.
     */
    defaultPort: string,
    /**
     * The user that logs in.
     */
    username: string,
    /**
     * The fingerprint of the host key of the server.
     */
    hostKeyFingerprint: string,
    /**
     * The hint of the fingerprint.
     */
    hostKeyFingerprintHint: string,
    /**
     * The folder on the server the backups go into.
     */
    path: string,
    /**
     * What the user logs in to the server with.
     */
    login: string,
    /**
     * Each way of logging in, in words.
     */
    logins: Record<SftpLogin, string>,
    /**
     * The choice of the form changing a server that keeps the login it has.
     */
    keepLogin: string,
    /**
     * The password of the user.
     */
    password: string,
    /**
     * The private key of the user.
     */
    privateKey: string,
    /**
     * The hint of the private key.
     */
    privateKeyHint: string,
    /**
     * The passphrase of the private key.
     */
    passphrase: string,
    /**
     * The hint of the passphrase.
     */
    passphraseHint: string,
    /**
     * The WebDAV connection a folder is reached through.
     */
    connection: string,
    /**
     * What the connection shows while none is chosen.
     */
    chooseConnection: string,
    /**
     * The hint of the connection of a folder of a WebDAV server.
     */
    connectionHint: string,
    /**
     * The hint of the connection of a folder of a Nextcloud.
     */
    nextcloudConnectionHint: string,
    /**
     * The hint of the connection when the tenant has no connection of the kind.
     */
    noConnections: string,
    /**
     * The folder the backups are kept in.
     */
    folder: string,
    /**
     * The hint of the folder of a WebDAV server.
     */
    folderHint: string,
    /**
     * The hint of the folder of a Nextcloud.
     */
    nextcloudFolderHint: string,
    /**
     * What shows for backups kept in the folder of the connection itself.
     */
    folderOfConnection: string,
    /**
     * The users of the Nextcloud the folder is shared with, to read.
     */
    sharedWithUsers: string,
    /**
     * The groups of the Nextcloud the folder is shared with, to read.
     */
    sharedWithGroups: string,
    /**
     * The hint of the users and the groups.
     */
    sharedWithHint: string,
    /**
     * What shows for a folder shared with no user or no group.
     */
    nobody: string,
    /**
     * The hint of a secret in the form adding a storage.
     */
    secretHint: string,
    /**
     * The hint of a secret in the form changing a storage.
     */
    keepSecretHint: string,
    /**
     * The hint of the form changing a storage.
     */
    editHint: string,
    /**
     * The button that opens the form adding a storage, and its heading.
     */
    add: string,
    /**
     * The button that opens the form changing a storage.
     */
    edit: string,
    /**
     * The button that removes a storage.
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
     * What shows while the api tests a storage, which may take a moment.
     */
    testing: string,
    /**
     * What screen readers hear once a storage was added, from its name.
     */
    added: (name: string) => string,
    /**
     * What screen readers hear once a storage was changed, from its name.
     */
    saved: (name: string) => string,
    /**
     * What screen readers hear once a storage was removed, from its name.
     */
    deleted: (name: string) => string,
    /**
     * The question before a storage is removed, from its name.
     */
    deleteQuestion: (name: string) => string,
    /**
     * What removing a storage does, and what happens to the backups on it.
     */
    deleteWarning: string
};
