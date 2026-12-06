/**
 * The amounts of one VAT rate of the expense being typed.
 */
export type ExpenseFormTotal = {
    /**
     * Tells the rate apart from the others while rates are added and removed.
     */
    key: number,
    /**
     * The VAT rate in percent, undefined until one is typed.
     */
    rate: number | undefined,
    /**
     * The amount before tax, undefined until one is typed.
     */
    net: number | undefined,
    /**
     * The VAT, undefined until one is typed or suggested.
     */
    tax: number | undefined,
    /**
     * Whether the user typed the VAT, which then stays as it is instead of following net and rate.
     */
    taxTyped: boolean
};