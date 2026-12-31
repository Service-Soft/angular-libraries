/**
 * The texts of the balances of the bank accounts, of `@service-soft/ngx-bank/bank-balances`, to translate them.
 */
export type BankBalancesLabels = {
    /**
     * The hint below a balance, the day the bank booked it on, which the latest statement closes with.
     */
    asOf: (day: string) => string,
    /**
     * What shows for an account whose first statement isn't imported yet.
     */
    noStatement: string
};