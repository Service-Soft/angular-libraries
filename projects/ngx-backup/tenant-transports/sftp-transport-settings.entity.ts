import { Property } from '@service-soft/ngx-entity/entity';

import { TenantTransportsUtilities } from './tenant-transports.utilities';

// the ports of TCP
const MAX_PORT: number = 65_535;

/**
 * The settings of an SFTP server, in the form of a transport.
 */
export class SftpTransportSettings {
    /**
     * The host of the server.
     */
    @Property.string({ displayName: () => TenantTransportsUtilities.getLabels().host, autocomplete: 'off' })
    host!: string;

    /**
     * The port of the server, empty or null for 22.
     */
    @Property.number({
        displayName: () => TenantTransportsUtilities.getLabels().port,
        description: () => TenantTransportsUtilities.getLabels().portHint,
        required: false,
        min: 1,
        max: MAX_PORT
    })
    port?: number | null;

    /**
     * The user logging in to the server.
     */
    @Property.string({ displayName: () => TenantTransportsUtilities.getLabels().username, autocomplete: 'off' })
    username!: string;

    /**
     * The folder on the server.
     */
    @Property.string({ displayName: () => TenantTransportsUtilities.getLabels().path, autocomplete: 'off' })
    path!: string;

    /**
     * The fingerprint of the host key of the server.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().hostKeyFingerprint,
        description: () => TenantTransportsUtilities.getLabels().hostKeyFingerprintHint,
        autocomplete: 'off',
        defaultWidths: [12, 12, 12]
    })
    hostKeyFingerprint!: string;
}