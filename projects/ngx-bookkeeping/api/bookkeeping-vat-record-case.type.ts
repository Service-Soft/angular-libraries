import { VatCase } from 'zibri-contract';

/**
 * What a user says an entry means for the VAT: a case of the api, or VAT the company owes itself instead of the supplier,
 * `BUYER_VAT`, or deducts without one who bills it, `BUYER_INPUT_TAX`, like the input tax of the former or import VAT. The
 * api takes these two as TAXED and INPUT_TAX with the `kind` of what was bought.
 */
export type BookkeepingVatRecordCase = VatCase | 'BUYER_VAT' | 'BUYER_INPUT_TAX';