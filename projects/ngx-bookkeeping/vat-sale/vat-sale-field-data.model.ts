import { VatSaleCustomer } from './vat-sale-customer.model';

/**
 * What the property of a VatSaleFieldComponent gives it in its `data`.
 */
export type VatSaleFieldData = {
    /**
     * Finds the customer by the `recipientId` of an invoice that states no address yet, like a new draft. It runs in the
     * injection context of the field.
     */
    findCustomer: (recipientId: string) => Promise<VatSaleCustomer | undefined>
};
