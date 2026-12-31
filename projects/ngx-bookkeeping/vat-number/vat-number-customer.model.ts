import { InvoiceAddressModel } from 'zibri-contract';

/**
 * What a VatNumberFieldComponent reads of the customer, or the address of an invoice, its VAT ID belongs to.
 */
export type VatNumberCustomer = Pick<InvoiceAddressModel, 'companyName' | 'street' | 'number' | 'postcode' | 'city'>;
