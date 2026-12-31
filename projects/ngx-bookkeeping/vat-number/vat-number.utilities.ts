import { VatNumberCheckRequestModel } from 'zibri-contract';

import { VatNumberCustomer } from './vat-number-customer.model';

/**
 * Works out what is asked about a VAT ID. Only used by VatNumberFieldComponent.
 */
export abstract class VatNumberUtilities {
    /**
     * Resolves what the api is asked about the VAT ID of a customer.
     * @param vatNumber - The VAT ID.
     * @param customer - What is known of the customer.
     * @returns The request, undefined while the VAT ID, or the name or the city it is compared with, is missing.
     */
    static resolveRequest(vatNumber: string | undefined, customer: Partial<VatNumberCustomer>): VatNumberCheckRequestModel | undefined {
        const [number, name, city]: string[] = [vatNumber, customer.companyName, customer.city].map(text => text?.trim() ?? '');
        if (!number || !name || !city) {
            return undefined;
        }
        return {
            vatNumber: number,
            name,
            street: [customer.street, customer.number].map(text => text?.trim() ?? '').join(' ').trim() || null,
            postcode: customer.postcode?.trim() || null,
            city
        };
    }
}
