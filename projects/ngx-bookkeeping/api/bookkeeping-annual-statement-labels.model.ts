/**
 * The texts of the annual statement, to translate them.
 */
export type BookkeepingAnnualStatementLabels = {
    /**
     * The heading of the annual statement of a fiscal year, with what the fiscal year is called.
     */
    title: (fiscalYear: string) => string,
    /**
     * What screen readers call the list of its steps.
     */
    steps: string,
    /**
     * The step of what the statements need beside the books, and of the checks of the app.
     */
    detailsStep: string,
    /**
     * The step of the balance sheet and the income statement.
     */
    statementsStep: string,
    /**
     * The tab of the balance sheet.
     */
    balanceSheet: string,
    /**
     * The tab of the income statement.
     */
    incomeStatement: string,
    /**
     * The step that closes the fiscal year.
     */
    closingStep: string,
    /**
     * The step of what the api asks of the closed fiscal year, like filing its E-Bilanz or adopting its annual accounts.
     */
    obligationsStep: string,
    /**
     * What that step says when the obligations couldn't be loaded.
     */
    obligationsFailed: string,
    /**
     * What an obligation says that has actions of its conformance on the api, like filing the E-Bilanz, while the app
     * registered none for it with provideAnnualStatementObligationActions.
     */
    actionMissing: string,
    /**
     * What that step says before the fiscal year is closed, whose obligations it will have then.
     */
    expectedObligations: string,
    /**
     * The button of that step before the fiscal year is closed, which leads back to the closing.
     */
    toClosing: string,
    /**
     * The label of the deadline of an obligation.
     */
    dueOn: string,
    /**
     * The label of the day an obligation was done on, and of the input of that day.
     */
    fulfilledOn: string,
    /**
     * The status of an obligation that isn't done.
     */
    open: string,
    /**
     * The status of an obligation that is done.
     */
    done: string,
    /**
     * The button that marks an obligation as done.
     */
    fulfill: string,
    /**
     * What screen readers call that button, with what the obligation asks, as the api describes it.
     */
    fulfillOf: (obligation: string) => string,
    /**
     * The button that marks an obligation as not done again.
     */
    revoke: string,
    /**
     * What screen readers call that button, with what the obligation asks, as the api describes it.
     */
    revokeOf: (obligation: string) => string,
    /**
     * What the view says once it marked an obligation as done.
     */
    fulfilled: string,
    /**
     * What the view says once it marked an obligation as not done again.
     */
    revoked: string,
    /**
     * What screen readers call the button of the action of an obligation, with its label and what the obligation asks,
     * as the api describes it.
     */
    actionOf: (action: string, obligation: string) => string,
    /**
     * The button of the last step once every obligation of the fiscal year is done.
     */
    finish: string,
    /**
     * The button of the last step while an obligation of the fiscal year isn't done yet.
     */
    finishWithOpenObligations: string,
    /**
     * What the view says once every step of a fiscal year is done.
     */
    complete: string,
    /**
     * What the view says once the user left the last step while an obligation of the closed fiscal year isn't done.
     */
    obligationsOpen: string,
    /**
     * What the annual statement says when the books have no fiscal year of the id it got.
     */
    notFound: string,
    /**
     * The link of the annual statement back to the table of every fiscal year.
     */
    back: string,
    /**
     * What the table of the annual statements is called.
     */
    list: string,
    /**
     * The column of how far the annual statement of a fiscal year is.
     */
    status: string,
    /**
     * The status of a fiscal year that isn't closed.
     */
    phaseOpen: string,
    /**
     * The status of a closed fiscal year that the api still asks something of, like filing its E-Bilanz.
     */
    phaseClosed: string,
    /**
     * The status of a closed fiscal year whose every obligation is done.
     */
    phaseDone: string,
    /**
     * The column of the deadline of the next obligation of a closed fiscal year that isn't done.
     */
    nextDeadline: string,
    /**
     * The button that starts the annual statement of the fiscal year chosen in the select beside it.
     */
    create: string,
    /**
     * Says that no annual statement was started yet.
     */
    none: string,
    /**
     * The heading of the drafts dated inside a fiscal year, which keep it from being closed.
     */
    drafts: string,
    /**
     * Says that the drafts keep the fiscal year from being closed until they are recorded, issued or deleted.
     */
    draftsHint: string,
    /**
     * Says that no draft is dated inside the fiscal year.
     */
    noDrafts: string,
    /**
     * Says that the drafts couldn't be loaded.
     */
    draftsLoadingFailed: string,
    /**
     * A draft expense, with its document number, its supplier and its document date.
     */
    draftExpense: (documentNumber: string, supplier: string, date: string) => string,
    /**
     * A draft invoice, with its number, its recipient and its date.
     */
    draftInvoice: (invoiceNumber: string, recipient: string, date: string) => string
};