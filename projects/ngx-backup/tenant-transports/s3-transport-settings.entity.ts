import { Property } from '@service-soft/ngx-entity/entity';
import { S3_ADDRESSING_STYLES, S3AddressingStyle } from 'zibri-contract';

import { TenantTransportsUtilities } from './tenant-transports.utilities';

/**
 * The settings of an S3 bucket, in the form of a transport.
 */
export class S3TransportSettings {
    /**
     * The address of the storage.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().endpoint,
        description: () => TenantTransportsUtilities.getLabels().endpointHint,
        autocomplete: 'off',
        defaultWidths: [12, 12, 12]
    })
    endpoint!: string;

    /**
     * The bucket.
     */
    @Property.string({ displayName: () => TenantTransportsUtilities.getLabels().bucket, autocomplete: 'off' })
    bucket!: string;

    /**
     * The region of the bucket.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().region,
        description: () => TenantTransportsUtilities.getLabels().regionHint,
        autocomplete: 'off'
    })
    region!: string;

    /**
     * The folder in the bucket the backups go below, empty or null for its top.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().prefix,
        description: () => TenantTransportsUtilities.getLabels().prefixHint,
        required: false,
        autocomplete: 'off'
    })
    prefix?: string | null;

    /**
     * Where the requests name the bucket.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().addressingStyle,
        displayStyle: 'dropdown',
        default: 'virtual-hosted',
        loadOptions: async () => await Promise.resolve(S3_ADDRESSING_STYLES.map(style => ({
            label: TenantTransportsUtilities.getLabels().addressingStyles[style],
            value: style
        })))
    })
    addressingStyle!: S3AddressingStyle;

    /**
     * The id of the access key.
     */
    @Property.string({ displayName: () => TenantTransportsUtilities.getLabels().accessKeyId, autocomplete: 'off' })
    accessKeyId!: string;
}