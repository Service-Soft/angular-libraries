/**
 * Why an entry takes VAT back.
 */
export type BookkeepingVatReasonLabels = {
    /**
     * That the price changed, or something was returned.
     */
    changed: string,
    /**
     * That the invoice won't be paid.
     */
    unpaid: string
};