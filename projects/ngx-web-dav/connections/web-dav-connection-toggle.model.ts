import { TenantWebDavConnectionModel } from 'zibri-contract';

/**
 * A click on a button of a connection that shows or hides one of its forms.
 */
export type WebDavConnectionToggle = {
    /**
     * The connection.
     */
    connection: TenantWebDavConnectionModel,
    /**
     * The click, whose button gets the focus back once the form closes.
     */
    event: Event
};