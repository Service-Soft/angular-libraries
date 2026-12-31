import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { WebDavConnectionKind } from 'zibri-contract';

import { BackupTransportEntityService } from './backup-transport-entity.service';
import { TenantTransportsUtilities } from './tenant-transports.utilities';

/**
 * The settings of a folder of a Nextcloud, in the form of a transport.
 */
export class NextcloudTransportSettings {
    /**
     * The Nextcloud connection the folder is reached through, logged in as the user who owns the folder.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().connection,
        description: () => inject(BackupTransportEntityService).resolveConnectionHint(WebDavConnectionKind.NEXTCLOUD),
        placeholder: () => TenantTransportsUtilities.getLabels().chooseConnection,
        displayStyle: 'dropdown',
        loadOptions: async () => await inject(BackupTransportEntityService).resolveConnectionOptions(WebDavConnectionKind.NEXTCLOUD),
        defaultWidths: [12, 12, 12]
    })
    connectionId!: string;

    /**
     * The folder, relative to the url of the connection, which only the app writes into.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().folder,
        description: () => TenantTransportsUtilities.getLabels().nextcloudFolderHint,
        autocomplete: 'off',
        defaultWidths: [12, 12, 12]
    })
    folder!: string;

    /**
     * The ids of the users of the Nextcloud the folder is shared with, who read the backups.
     */
    @Property.array({
        displayName: () => TenantTransportsUtilities.getLabels().sharedWithUsers,
        description: () => TenantTransportsUtilities.getLabels().sharedWithHint,
        defaultWidths: [12, 12, 12],
        items: { type: 'string' }
    })
    sharedWithUsers!: string[];

    /**
     * The ids of the groups of the Nextcloud the folder is shared with.
     */
    @Property.array({
        displayName: () => TenantTransportsUtilities.getLabels().sharedWithGroups,
        description: () => TenantTransportsUtilities.getLabels().sharedWithHint,
        defaultWidths: [12, 12, 12],
        items: { type: 'string' }
    })
    sharedWithGroups!: string[];
}