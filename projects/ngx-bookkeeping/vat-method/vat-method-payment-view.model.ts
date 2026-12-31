/**
 * A payment of the first day of a VAT method as its dialog asks about it. Only used by the VAT method.
 */
export type VatMethodPaymentView = {
    /**
     * The id of the payment.
     */
    id: string,
    /**
     * What it is for and its amount.
     */
    label: string,
    /**
     * Whether it came in before the payment that made the company charge VAT, undefined until the user says so.
     */
    isBefore: boolean | undefined
};
