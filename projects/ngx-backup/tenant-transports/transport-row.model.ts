import { TenantBackupTransportModel } from 'zibri-contract';

import { TransportDetail } from './transport-detail.model';

/**
 * A transport as it shows in the list.
 */
export type TransportRow = {
    /**
     * The transport.
     */
    transport: TenantBackupTransportModel,
    /**
     * Its kind, in words.
     */
    kind: string,
    /**
     * Its settings, in words.
     */
    details: TransportDetail[],
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * Whether the form changing it shows.
     */
    editing: boolean
};