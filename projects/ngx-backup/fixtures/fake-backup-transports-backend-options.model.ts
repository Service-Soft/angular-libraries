import { TenantBackupTransportKindModel, TenantBackupTransportModel } from 'zibri-contract';

/**
 * How a FakeBackupTransportsBackend answers.
 */
export type FakeBackupTransportsBackendOptions = {
    /**
     * The url it has the routes at, BACKUP_TRANSPORTS_BASE_URL by default.
     */
    baseUrl?: string,
    /**
     * The transports it starts with, BACKUP_TRANSPORTS by default. They log in with BACKUP_TRANSPORT_SECRET.
     */
    transports?: TenantBackupTransportModel[],
    /**
     * The kinds the app lets the tenant add, BACKUP_TRANSPORT_KINDS by default.
     */
    kinds?: TenantBackupTransportKindModel[],
    /**
     * The only secret the storages accept, like BACKUP_TRANSPORT_SECRET: a test of a bucket or an SFTP server with any
     * other is refused with 400, like by a storage that refused the login. Every secret is accepted by default.
     */
    secret?: string,
    /**
     * The backups stored on each transport, by its id. Removing it or changing its settings is refused with 409.
     */
    backups?: Record<string, string[]>,
    /**
     * Whether it answers every request with 503, like an api that is down.
     */
    unavailable?: boolean
};
