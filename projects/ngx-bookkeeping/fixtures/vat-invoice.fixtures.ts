import { DateRange, Property } from '@service-soft/ngx-entity/entity';
import { VatNumberCustomer } from '@service-soft/ngx-bookkeeping/vat-number';
import { VatSaleCustomer, VatSaleFieldData } from '@service-soft/ngx-bookkeeping/vat-sale';
import { VatModel } from 'zibri-contract';

/**
 * The customers of the app, by their id.
 */
export const VAT_CUSTOMERS: Record<string, VatSaleCustomer> = {
    'b0000001-0000-4000-8000-000000000071': { company: true, countryId: 'AT', vatNumber: 'ATU12345678' }
};

/**
 * An item of an invoice of an app, whose VAT is asked as what was sold.
 */
export class VatInvoiceItem {
    /**
     * What it is called.
     */
    @Property.string({ displayName: 'Description' })
    name!: string;

    /**
     * Its VAT.
     */
    @Property.custom({
        displayName: 'VAT',
        component: async () => (await import('@service-soft/ngx-bookkeeping/vat-sale')).VatSaleFieldComponent,
        data: { findCustomer: async recipientId => await Promise.resolve(VAT_CUSTOMERS[recipientId]) } satisfies VatSaleFieldData,
        defaultWidths: [12, 12, 12]
    })
    vat!: VatModel;
}

/**
 * The address of an invoice, as far as the VAT depends on it.
 */
export class VatInvoiceAddress {
    /**
     * Whether it is a company.
     */
    @Property.boolean({ displayName: 'Company' })
    company!: boolean;

    /**
     * Its country.
     */
    @Property.string({ displayName: 'Country' })
    countryId!: string;
}

/**
 * An invoice of an app.
 */
export class VatInvoice {
    /**
     * Its customer.
     */
    recipientId?: string;

    /**
     * The day it was done.
     */
    @Property.date({ displayName: 'Performance date' })
    performanceDate!: Date;

    /**
     * The period it was done in.
     */
    performancePeriod?: DateRange;

    /**
     * Its address, undefined for a new draft.
     */
    @Property.object({ displayName: 'Address', cls: () => VatInvoiceAddress, display: invoice => invoice.customerAddressData != undefined, required: false })
    customerAddressData?: VatInvoiceAddress;

    /**
     * What it bills.
     */
    @Property.array({ displayName: 'Items', items: { type: 'object', cls: () => VatInvoiceItem, displayStyle: 'rows', divided: true } })
    items!: VatInvoiceItem[];
}

/**
 * A customer of an app, whose VAT ID is checked once it is entered.
 */
export class VatCustomer implements Partial<VatNumberCustomer> {
    /**
     * Its name.
     */
    @Property.string({ displayName: 'Company name' })
    companyName!: string;

    /**
     * Its street.
     */
    @Property.string({ displayName: 'Street' })
    street!: string;

    /**
     * Its house number.
     */
    @Property.string({ displayName: 'House number' })
    number!: string;

    /**
     * Its postcode.
     */
    @Property.string({ displayName: 'Postal code' })
    postcode!: string;

    /**
     * Its city.
     */
    @Property.string({ displayName: 'City' })
    city!: string;

    /**
     * Its VAT ID.
     */
    @Property.custom({
        displayName: 'VAT ID',
        component: async () => (await import('@service-soft/ngx-bookkeeping/vat-number')).VatNumberFieldComponent,
        required: false,
        defaultWidths: [12, 12, 12]
    })
    vatNumber?: string;
}
