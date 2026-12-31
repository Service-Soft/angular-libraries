import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { WebDavConnectionKind } from 'zibri-contract';

import { BackupTransportEntityService } from './backup-transport-entity.service';
import { TenantTransportsUtilities } from './tenant-transports.utilities';

/**
 * The settings of a folder of a WebDAV server, in the form of a transport.
 */
export class WebDavTransportSettings {
    /**
     * The WebDAV connection the folder is reached through, whose password it logs in with.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().connection,
        description: () => inject(BackupTransportEntityService).resolveConnectionHint(WebDavConnectionKind.WEB_DAV),
        placeholder: () => TenantTransportsUtilities.getLabels().chooseConnection,
        displayStyle: 'dropdown',
        loadOptions: async () => await inject(BackupTransportEntityService).resolveConnectionOptions(WebDavConnectionKind.WEB_DAV),
        defaultWidths: [12, 12, 12]
    })
    connectionId!: string;

    /**
     * The folder, relative to the url of the connection, empty for the folder of the connection.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().folder,
        description: () => TenantTransportsUtilities.getLabels().folderHint,
        required: false,
        autocomplete: 'off',
        defaultWidths: [12, 12, 12]
    })
    folder?: string;
}