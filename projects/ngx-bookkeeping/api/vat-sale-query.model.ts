/**
 * What the api needs to know about something sold to ask what it is, see `findVatItemQuestion` of BookkeepingService.
 */
export type VatSaleQuery = {
    /**
     * The day it was done or delivered, the last one of a period, at midnight UTC.
     */
    day: Date,
    /**
     * The code of the country the customer is based in, like `AT`.
     */
    countryId: string,
    /**
     * Whether the customer is a business.
     */
    isBusiness: boolean,
    /**
     * The VAT ID of the customer, undefined for none.
     */
    vatNumber?: string
};
