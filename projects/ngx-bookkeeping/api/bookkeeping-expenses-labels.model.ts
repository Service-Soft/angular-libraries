/**
 * The texts of the expenses and of the form that enters, changes and corrects one.
 */
export type BookkeepingExpensesLabels = {
    /**
     * The button that enters a new expense.
     */
    add: string,
    /**
     * The label of the table of the expenses, which screen readers say on entering it.
     */
    list: string,
    /**
     * The header of the column of the state of an expense: a draft, recorded, corrected or a correction.
     */
    status: string,
    /**
     * Shown while no expense matches.
     */
    noExpenses: string,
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
     * The button that records a draft.
     */
    record: string,
    /**
     * What screen readers call the button that records a draft, by its document number.
     */
    recordOf: (documentNumber: string) => string,
    /**
     * The question before the selected drafts are recorded.
     */
    recordSelectedTitle: string,
    /**
     * The text below it.
     */
    recordSelectedParagraph: string,
    /**
     * The item above the table that deletes the selected drafts.
     */
    deleteSelected: string,
    /**
     * The question before the selected drafts are deleted.
     */
    deleteSelectedTitle: string,
    /**
     * The text below it.
     */
    deleteSelectedParagraph: string,
    /**
     * Why a draft can't be recorded yet: no open fiscal year holds the day of its document.
     */
    notRecordable: string,
    /**
     * What the expenses say while the books have no fiscal year: they are saved as drafts, and recorded later.
     */
    draftsWithoutFiscalYears: string,
    /**
     * The button that corrects a recorded expense.
     */
    correct: string,
    /**
     * What screen readers call the button that corrects a recorded expense, by its document number.
     */
    correctOf: (documentNumber: string) => string,
    /**
     * The title of the form of a draft, by its document number.
     */
    editTitle: (documentNumber: string) => string,
    /**
     * The title of an expense the user only reads, like a recorded one, by its document number.
     */
    viewTitle: (documentNumber: string) => string,
    /**
     * What the form of a correction says it does.
     */
    correctText: string,
    /**
     * The label of the name of the supplier, in the box of the supplier of the form.
     */
    supplierName: string,
    /**
     * The label of the address of the supplier, in the box of the supplier of the form.
     */
    supplierAddress: string,
    /**
     * The hint of the address of the supplier.
     */
    supplierAddressHint: string,
    /**
     * The label of the VAT identification number of the supplier, in the box of the supplier of the form.
     */
    vatId: string,
    /**
     * The label of the country the supplier is based in, in the box of the supplier of the form.
     */
    supplierCountry: string,
    /**
     * The hint of that country.
     */
    supplierCountryHint: string,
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
     * The currency of the document.
     */
    currency: string,
    /**
     * The hint of the currency.
     */
    currencyHint: string,
    /**
     * What an expense in another currency than the books is converted at.
     */
    exchangeRate: string,
    /**
     * A published rate, like '1 EUR = 1.1698 USD', with the day it is of.
     */
    exchangeRateOn: (rate: string, day: string) => string,
    /**
     * A rate the user entered, like '1 EUR = 1.1698 USD'.
     */
    exchangeRateByHand: (rate: string) => string,
    /**
     * The label of the rate the user enters for a currency no rate is published of.
     */
    exchangeRateEntered: (currency: string, booksCurrency: string) => string,
    /**
     * The hint of the rate the user enters.
     */
    exchangeRateEnteredHint: (currency: string) => string,
    /**
     * The rate the VAT of a month was converted at, by the month, like 'April 2026'.
     */
    exchangeRateOfVat: (month: string) => string,
    /**
     * The total with VAT in the currency of the books.
     */
    totalConverted: (booksCurrency: string) => string,
    /**
     * That total, which is only about right, as the VAT may be converted at another rate.
     */
    totalConvertedAbout: (total: string) => string,
    /**
     * The heading of the items, what the document bills.
     */
    items: string,
    /**
     * The hint of the items.
     */
    itemsHint: string,
    /**
     * What an item is.
     */
    itemDescription: string,
    /**
     * The hint of the account of an item.
     */
    itemAccountHint: string,
    /**
     * The button that adds an item.
     */
    addItem: string,
    /**
     * The amount with VAT.
     */
    gross: string,
    /**
     * The checkbox that lets the user choose an account for each item.
     */
    accountsDiffer: string,
    /**
     * The checkbox that lets the user type the VAT the document states.
     */
    taxDiffers: string,
    /**
     * What an item is for the VAT, like why the document states none for it.
     */
    vatReason: string,
    /**
     * The hint of the reason of an item, while the country of the supplier isn't known, which the reasons depend on.
     */
    vatReasonCountryHint: string,
    /**
     * The VAT the company owes itself instead of the supplier, below the items, by its rate.
     */
    owedTaxOf: (rate: string) => string,
    /**
     * What of the total is VAT itself that the company deducts, below the items, by its name, like 'Import VAT'.
     */
    deductedTaxOf: (name: string) => string,
    /**
     * The heading of the amounts per VAT rate, for the VAT the document states.
     */
    totals: string,
    /**
     * The VAT rate.
     */
    rate: string,
    /**
     * The amount before tax.
     */
    net: string,
    /**
     * The VAT.
     */
    tax: string,
    /**
     * The hint of the VAT of a rate.
     */
    taxHint: string,
    /**
     * The VAT of a rate below the items.
     */
    taxOf: (rate: string) => string,
    /**
     * The error of VAT that isn't the one of its rate, by the rate and the VAT worked out.
     */
    taxOff: (rate: string, calculated: string) => string,
    /**
     * The receipt of an expense, its document.
     */
    receiptFile: string,
    /**
     * The hint of the receipt.
     */
    receiptHint: string,
    /**
     * The hint of the receipt once an e-invoice filled in the fields.
     */
    receiptRead: string,
    /**
     * The hint of the receipt once an e-invoice that doesn't add up filled in the fields, by what doesn't, as the server
     * states it.
     */
    receiptFindings: (findings: string) => string,
    /**
     * The button that adds a supplier of the app.
     */
    addSupplier: string,
    /**
     * That the seller of an e-invoice isn't a supplier of the app yet.
     */
    supplierUnknown: (seller: string) => string,
    /**
     * The checkbox that lets the user type what the document states of the supplier.
     */
    supplierDiffers: string,
    /**
     * The checkbox that confirms saving an expense for another supplier than the seller its e-invoice names.
     */
    supplierConfirmed: string,
    /**
     * The hint of that checkbox, by the seller the e-invoice names.
     */
    supplierMismatch: (seller: string) => string
};