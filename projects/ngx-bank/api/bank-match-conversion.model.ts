/**
 * What a payment pays of an expense in another currency.
 */
export type BankMatchConversion = {
    /**
     * The currency of the expense, as an ISO 4217 code like 'USD'.
     */
    currency: string,
    /**
     * How much of that currency one unit of the currency of the books was when the expense was recorded, as a decimal string,
     * undefined for a draft without a rate.
     */
    rate: string | undefined,
    /**
     * What the payment pays of the expense, as a decimal string in its currency, undefined where only the user knows it.
     */
    amount: string | undefined
};
