import { TenantWebDavConnectionModel } from 'zibri-contract';

/**
 * A connection as it shows in the list.
 */
export type WebDavConnectionRow = {
    /**
     * The connection.
     */
    connection: TenantWebDavConnectionModel,
    /**
     * What server it reaches, in words.
     */
    kind: string,
    /**
     * The id of its heading, which describes its buttons.
     */
    headingId: string,
    /**
     * Whether the form changing it shows.
     */
    editing: boolean,
    /**
     * Whether the form changing its password shows.
     */
    changingPassword: boolean
};