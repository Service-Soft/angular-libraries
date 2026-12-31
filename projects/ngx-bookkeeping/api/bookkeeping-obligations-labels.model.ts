/**
 * The texts of what is due during a fiscal year, like the return of the VAT of a month, of
 * `@service-soft/ngx-bookkeeping/period-obligations` and of the annual statement, to translate them. What each asks comes from
 * the api, in the language of the request.
 */
export type BookkeepingObligationsLabels = {
    /**
     * The heading of the view.
     */
    title: string,
    /**
     * The status of one that isn't done and whose deadline has passed.
     */
    overdue: string,
    /**
     * The label of the first day it can be done on, until that has come.
     */
    fulfillableFrom: string,
    /**
     * The label of what it asks to pay, or what was filed to pay once it is done.
     */
    toPay: string,
    /**
     * The label of what is paid back to the company.
     */
    toGetBack: string,
    /**
     * The label of the input of the amount filed.
     */
    filedAmount: string,
    /**
     * The hint of that input, that an amount paid back is below 0.
     */
    filedAmountHint: string,
    /**
     * Says that the amount entered isn't what the books come to, with that.
     */
    amountDiffers: (amount: string) => string,
    /**
     * The button that enters the values of the fiscal year it asks for.
     */
    enterValues: string,
    /**
     * The button that downloads it as a file, with the name of the format, like 'JSON', and its extension, like 'json'.
     */
    exportAs: (name: string, extension: string) => string,
    /**
     * Says that nothing can be done now.
     */
    nothingDue: string,
    /**
     * Says what comes next, with its name, the first day it can be done on and its deadline.
     */
    next: (title: string, from: string, dueOn: string) => string,
    /**
     * What opens those that are done, with how many there are.
     */
    doneCount: (count: number) => string,
    /**
     * What screen readers call the pages of those that are done.
     */
    donePages: string,
    /**
     * What opens those of a part of a fiscal year in its annual statement, with how many aren't done and how many there are.
     */
    duringYear: (open: number, count: number) => string
};