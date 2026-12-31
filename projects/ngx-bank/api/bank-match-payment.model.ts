/**
 * A payment as far as it says what it pays of an expense in another currency.
 */
export type BankMatchPayment = {
    /**
     * The currency of the account it is booked on.
     */
    currency: string,
    /**
     * What of it is open, without a sign, as a decimal string.
     */
    amount: string,
    /**
     * What the bank says was paid in another currency for all of that, as a decimal string without a sign, or undefined.
     */
    instructedAmount: string | undefined,
    /**
     * The currency of what the bank says was paid, or undefined.
     */
    instructedCurrency: string | undefined
};
