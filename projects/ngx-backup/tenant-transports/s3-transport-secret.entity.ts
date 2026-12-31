import { Property } from '@service-soft/ngx-entity/entity';

import { TenantTransportsUtilities } from './tenant-transports.utilities';

/**
 * The secret of an S3 bucket, in the form of a transport. The api never answers it, so the form of a bucket that has
 * one starts empty, and keeps it while it stays empty.
 */
export class S3TransportSecret {
    /**
     * Whether the bucket has a secret already, which the field then keeps while it stays empty. Never sent.
     */
    @Property.boolean({ displayName: 'Stored', required: false, display: false })
    stored?: boolean;

    /**
     * The secret access key.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().secretAccessKey,
        description: secret => secret.stored === true
            ? TenantTransportsUtilities.getLabels().keepSecretHint
            : TenantTransportsUtilities.getLabels().secretHint,
        password: true,
        confirmation: false,
        passwordStrength: false,
        defaultWidths: [12, 12, 12]
    })
    secretAccessKey?: string;
}