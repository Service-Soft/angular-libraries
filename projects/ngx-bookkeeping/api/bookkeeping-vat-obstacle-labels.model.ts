/**
 * What keeps the lines of an entry from saying what its VAT is for.
 */
export type BookkeepingVatObstacleLabels = {
    /**
     * That an account for revenue with VAT, or for what customers pay less of it, is booked without the VAT.
     */
    revenueWithoutVat: (account: string, rate: string) => string,
    /**
     * That the VAT isn't the one of the revenue.
     */
    otherAmount: (account: string, tax: string, rate: string, expected: string) => string,
    /**
     * That the VAT waits for the customer to pay, and the account it belongs on until then.
     */
    stillWaits: (account: string) => string,
    /**
     * That the VAT is owed already, and the account it belongs on.
     */
    isOwed: (account: string) => string,
    /**
     * That a customer pays an invoice, which rather its bank transaction books.
     */
    customerPayment: string,
    /**
     * That input tax of VAT the company owes itself is deducted, and no line owes that VAT.
     */
    notOwed: (account: string) => string,
    /**
     * That the lines don't show it for any other reason.
     */
    unclear: string
};