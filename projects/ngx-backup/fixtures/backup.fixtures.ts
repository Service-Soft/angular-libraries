import { TenantBackupTransportKindModel, TenantBackupTransportModel, ZIBRI_BACKUP_TRANSPORT_KINDS } from 'zibri-contract';

import { WEB_DAV_IDS, WEB_DAV_TENANT_ID } from '../../ngx-web-dav/fixtures/web-dav.fixtures';

// The storage a small agency keeps its backups on, as the backup transport routes of zibri answer it: a bucket, an SFTP
// server of its archive, and folders of its Nextcloud and of its office server, through the WebDAV connections of the
// fixtures of ngx-web-dav.

/**
 * The url the specs and stories have the backup transport routes at.
 */
export const BACKUP_TRANSPORTS_BASE_URL: string = '/api/backup-transports';

/**
 * The ids of the transports, by what they are.
 */
export const BACKUP_TRANSPORT_IDS: Record<'bucket' | 'archive' | 'nextcloud' | 'officeServer' | 'tape', string> = {
    bucket: 'c8000000-0000-4000-8000-000000000001',
    archive: 'c8000000-0000-4000-8000-000000000002',
    nextcloud: 'c8000000-0000-4000-8000-000000000003',
    officeServer: 'c8000000-0000-4000-8000-000000000004',
    tape: 'c8000000-0000-4000-8000-000000000005'
};

/**
 * The only secret the storages of the fixtures accept, as the secret access key of the bucket and the password of the
 * SFTP server.
 */
export const BACKUP_TRANSPORT_SECRET: string = 'storage-secret';

/**
 * The bucket of the agency.
 */
export const BUCKET_TRANSPORT: TenantBackupTransportModel = {
    id: BACKUP_TRANSPORT_IDS.bucket,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Office bucket',
    kind: ZIBRI_BACKUP_TRANSPORT_KINDS.S3,
    settings: {
        endpoint: 'https://s3.eu-central-1.amazonaws.com',
        bucket: 'agency-backups',
        region: 'eu-central-1',
        accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
        prefix: 'nightly',
        addressingStyle: 'virtual-hosted'
    }
};

/**
 * The SFTP server of the archive of the agency.
 */
export const ARCHIVE_TRANSPORT: TenantBackupTransportModel = {
    id: BACKUP_TRANSPORT_IDS.archive,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Archive server',
    kind: ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP,
    settings: {
        host: 'archive.example.com',
        port: 2222,
        username: 'backup',
        hostKeyFingerprint: 'SHA256:nThbg6kXUpJWGl7E1IGOCspRomTxdCARLviKw6E5SY8',
        path: '/srv/backups/agency'
    }
};

/**
 * The folder of the Nextcloud of the agency, which Ada and the management read on their devices.
 */
export const NEXTCLOUD_TRANSPORT: TenantBackupTransportModel = {
    id: BACKUP_TRANSPORT_IDS.nextcloud,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Nextcloud',
    kind: ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD,
    settings: {
        connectionId: WEB_DAV_IDS.nextcloud,
        folder: 'Backups',
        sharedWithUsers: ['ada'],
        sharedWithGroups: ['management']
    }
};

/**
 * The folder of the connection to the office server.
 */
export const OFFICE_SERVER_TRANSPORT: TenantBackupTransportModel = {
    id: BACKUP_TRANSPORT_IDS.officeServer,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Office server',
    kind: ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV,
    settings: {
        connectionId: WEB_DAV_IDS.officeServer,
        folder: ''
    }
};

/**
 * A tape library, of a kind of storage the app offers that the view doesn't know.
 */
export const TAPE_TRANSPORT: TenantBackupTransportModel = {
    id: BACKUP_TRANSPORT_IDS.tape,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Tape library',
    kind: 'tape',
    settings: {
        library: 'LTO-9 in the basement',
        slots: [4, 5]
    }
};

/**
 * The storage of the tenant, by name.
 */
export const BACKUP_TRANSPORTS: TenantBackupTransportModel[] = [
    ARCHIVE_TRANSPORT,
    NEXTCLOUD_TRANSPORT,
    BUCKET_TRANSPORT,
    OFFICE_SERVER_TRANSPORT
];

/**
 * The kinds of storage the app offers, every kind zibri ships.
 */
export const BACKUP_TRANSPORT_KINDS: TenantBackupTransportKindModel[] = Object.values(ZIBRI_BACKUP_TRANSPORT_KINDS).map(name => ({ name }));

/**
 * The backups stored on the bucket, which keep it from being removed.
 */
export const BUCKET_BACKUPS: string[] = ['nightly-2026-11-25', 'nightly-2026-11-26'];