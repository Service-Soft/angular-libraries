import { DateRange } from '@service-soft/ngx-entity/entity';

import { VatSaleCustomer } from './vat-sale-customer.model';

/**
 * What a VatSaleFieldComponent reads of the invoice, or the recurring invoice, its item is in. The invoice of your app names
 * these values like the models of `zibri-contract` do.
 */
export type VatSaleInvoice = {
    /**
     * The address of the customer, undefined for a new draft, whose customer the `recipientId` names.
     */
    customerAddressData?: Partial<VatSaleCustomer> | null,
    /**
     * The id of the customer.
     */
    recipientId?: string | null,
    /**
     * The day it was done or delivered.
     */
    performanceDate?: Date | null,
    /**
     * The period it was done in, which counts before the day.
     */
    performancePeriod?: Partial<DateRange> | null,
    /**
     * The first day of a recurring invoice, which has no day of performance.
     */
    startsOn?: Date | null
};
