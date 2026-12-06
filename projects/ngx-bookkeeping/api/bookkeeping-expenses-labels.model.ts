/**
 * The texts of the expenses and of the form that enters, changes and corrects one.
 */
export type BookkeepingExpensesLabels = {
    /**
     * The label of the search.
     */
    search: string,
    /**
     * The hint of the search.
     */
    searchHint: string,
    /**
     * The button that enters a new expense.
     */
    add: string,
    /**
     * Shown while no expense matches.
     */
    noExpenses: string,
    /**
     * What screen readers call the pages of the expenses.
     */
    pages: string,
    /**
     * Who issued the document of an expense.
     */
    supplier: string,
    /**
     * The total of an expense, with its VAT.
     */
    total: string,
    /**
     * The status of an expense not recorded yet.
     */
    draft: string,
    /**
     * The status of a recorded expense.
     */
    recorded: string,
    /**
     * The status of an expense recorded in place of another.
     */
    correction: string,
    /**
     * The status of a recorded expense another one corrects, which isn't on the page.
     */
    correctedExpense: string,
    /**
     * The status of a recorded expense another one corrects, by the document number of the correction.
     */
    correctedBy: (documentNumber: string) => string,
    /**
     * The button that downloads the receipt of an expense.
     */
    receipt: string,
    /**
     * What screen readers call the button that downloads the receipt of an expense, by its document number.
     */
    receiptOf: (documentNumber: string) => string,
    /**
     * The button that changes a draft.
     */
    edit: string,
    /**
     * What screen readers call the button that changes a draft, by its document number.
     */
    editOf: (documentNumber: string) => string,
    /**
     * The button that records a draft.
     */
    record: string,
    /**
     * What screen readers call the button that records a draft, by its document number.
     */
    recordOf: (documentNumber: string) => string,
    /**
     * The button that deletes a draft.
     */
    delete: string,
    /**
     * What screen readers call the button that deletes a draft, by its document number.
     */
    deleteOf: (documentNumber: string) => string,
    /**
     * The button that corrects a recorded expense.
     */
    correct: string,
    /**
     * What screen readers call the button that corrects a recorded expense, by its document number.
     */
    correctOf: (documentNumber: string) => string,
    /**
     * Said once a draft was entered, by its document number.
     */
    created: (documentNumber: string) => string,
    /**
     * Said once a draft was changed, by its document number.
     */
    updated: (documentNumber: string) => string,
    /**
     * Said once a draft was deleted, by its document number.
     */
    deleted: (documentNumber: string) => string,
    /**
     * Said once a draft was recorded, by its document number.
     */
    recordedExpense: (documentNumber: string) => string,
    /**
     * Said once an expense was corrected, by the document number of the correction.
     */
    corrected: (documentNumber: string) => string,
    /**
     * The title of the form of a new expense.
     */
    newTitle: string,
    /**
     * The title of the form of a draft, by its document number.
     */
    editTitle: (documentNumber: string) => string,
    /**
     * The title of the form of a correction, by the document number of the expense it corrects.
     */
    correctTitle: (documentNumber: string) => string,
    /**
     * What the form of a correction says it does.
     */
    correctText: string,
    /**
     * The name of the supplier.
     */
    supplierName: string,
    /**
     * The address of the supplier.
     */
    supplierAddress: string,
    /**
     * The hint of the address of the supplier.
     */
    supplierAddressHint: string,
    /**
     * The VAT identification number of the supplier.
     */
    vatId: string,
    /**
     * The hint of the document number.
     */
    documentNumberHint: string,
    /**
     * The day an expense is due.
     */
    dueDate: string,
    /**
     * The hint of the account.
     */
    accountHint: string,
    /**
     * The heading of the amounts per VAT rate.
     */
    totals: string,
    /**
     * What screen readers call the amounts of one VAT rate, by their position.
     */
    totalOf: (index: number) => string,
    /**
     * The VAT rate.
     */
    rate: string,
    /**
     * The amount before tax.
     */
    net: string,
    /**
     * The VAT of a rate.
     */
    tax: string,
    /**
     * The hint of the VAT of a rate.
     */
    taxHint: string,
    /**
     * The button that adds a VAT rate.
     */
    addTotal: string,
    /**
     * The button that removes a VAT rate.
     */
    removeTotal: string,
    /**
     * What screen readers call the button that removes the amounts of a VAT rate, by their position.
     */
    removeTotalOf: (index: number) => string,
    /**
     * The error of a VAT rate given twice.
     */
    rateTwice: string,
    /**
     * The receipt of an expense, its document.
     */
    receiptFile: string,
    /**
     * The hint of the receipt.
     */
    receiptHint: string,
    /**
     * The button that saves a draft.
     */
    save: string,
    /**
     * The button that records a correction.
     */
    saveCorrection: string
};