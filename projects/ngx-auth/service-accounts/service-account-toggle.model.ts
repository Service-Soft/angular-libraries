import { ServiceAccountModel } from 'zibri-contract';

/**
 * A click on a button of a service account that shows or hides one of its forms.
 */
export type ServiceAccountToggle = {
    /**
     * The service account.
     */
    serviceAccount: ServiceAccountModel,
    /**
     * The click, whose button gets the focus back once the form closes.
     */
    event: Event
};