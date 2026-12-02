import { TenantBackupTransportModel } from 'zibri-contract';

/**
 * A click on a button of a transport in the list.
 */
export type TransportClick = {
    /**
     * The transport.
     */
    transport: TenantBackupTransportModel,
    /**
     * The click, whose button gets the focus back once what it opened closes.
     */
    event: Event
};