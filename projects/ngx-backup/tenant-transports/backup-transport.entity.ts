import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { ZIBRI_BACKUP_TRANSPORT_KINDS, ZIBRI_BACKUP_TRANSPORT_LIMITS } from 'zibri-contract';

import { BackupTransportEntityService } from './backup-transport-entity.service';
import { NextcloudTransportSettings } from './nextcloud-transport-settings.entity';
import { S3TransportSecret } from './s3-transport-secret.entity';
import { S3TransportSettings } from './s3-transport-settings.entity';
import { SftpTransportSecret } from './sftp-transport-secret.entity';
import { SftpTransportSettings } from './sftp-transport-settings.entity';
import { TenantTransportsUtilities } from './tenant-transports.utilities';
import { WebDavTransportSettings } from './web-dav-transport-settings.entity';

/**
 * A transport, as the BackupTransportEntityService reads it for the table and the dialogs of the storage of the tenant:
 * its name, its kind, which is chosen once, as it is added, and the settings and the secret of the kind. A kind the
 * view doesn't know has no fields of its settings, so only its name changes. The secret is never answered by the api,
 * so it is only what the user sets. Its texts are the ones of provideBackupConfig.
 */
export class BackupTransport {
    /**
     * The id of the transport.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * What the storage is called, like Office bucket.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().name,
        // the settings of a kind the view knows change in the form as well, unless backups are stored on it
        description: transport => transport.id != undefined && TenantTransportsUtilities.isKnownKind(transport.kind ?? '')
            ? TenantTransportsUtilities.getLabels().editHint
            : TenantTransportsUtilities.getLabels().nameHint,
        maxLength: ZIBRI_BACKUP_TRANSPORT_LIMITS.NAME_MAX_LENGTH,
        autocomplete: 'off'
    })
    name!: string;

    /**
     * The kind of the storage, one the api offers that the view knows, chosen as it is added.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().kind,
        placeholder: () => TenantTransportsUtilities.getLabels().chooseKind,
        displayStyle: 'dropdown',
        loadOptions: async () => await inject(BackupTransportEntityService).resolveKindOptions(),
        display: transport => transport.id == undefined
    })
    kind!: string;

    /**
     * The settings of the kind, which the api tests before it saves them.
     */
    @Property.oneOf({
        displayName: () => TenantTransportsUtilities.getLabels().settings,
        shape: transport => transport.kind,
        shapes: {
            [ZIBRI_BACKUP_TRANSPORT_KINDS.S3]: { type: 'object', cls: () => S3TransportSettings },
            [ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP]: { type: 'object', cls: () => SftpTransportSettings },
            [ZIBRI_BACKUP_TRANSPORT_KINDS.WEB_DAV]: { type: 'object', cls: () => WebDavTransportSettings },
            [ZIBRI_BACKUP_TRANSPORT_KINDS.NEXTCLOUD]: { type: 'object', cls: () => NextcloudTransportSettings }
        }
    })
    settings!: Record<string, unknown>;

    /**
     * The secret of the kind, which the api never answers: the one of a folder of a WebDAV server or a Nextcloud is the
     * password of its connection. Required as the storage is added; an existing one keeps it unless the user sets a
     * new one.
     */
    @Property.oneOf({
        displayName: () => TenantTransportsUtilities.getLabels().secret,
        required: transport => transport.id == undefined,
        shape: transport => transport.kind,
        shapes: {
            [ZIBRI_BACKUP_TRANSPORT_KINDS.S3]: { type: 'object', cls: () => S3TransportSecret },
            [ZIBRI_BACKUP_TRANSPORT_KINDS.SFTP]: { type: 'object', cls: () => SftpTransportSecret }
        }
    })
    secret?: Record<string, unknown>;
}