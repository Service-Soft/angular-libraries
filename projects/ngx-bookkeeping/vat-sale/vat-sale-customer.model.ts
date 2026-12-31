import { InvoiceAddressModel } from 'zibri-contract';

/**
 * What the VAT of something sold depends on about its customer.
 */
export type VatSaleCustomer = Pick<InvoiceAddressModel, 'company' | 'countryId' | 'vatNumber'>;
