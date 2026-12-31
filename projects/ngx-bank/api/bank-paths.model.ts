/**
 * The paths of the routes below their urls: the bank routes below the baseUrl, `<baseUrl>/<path>`, the invoices below
 * the invoicingUrl, and the expenses and the accounts of the books below the bookkeepingUrl.
 */
export type BankPaths = {
    /**
     * The bank accounts, which a POST adds to. 'accounts' by default.
     */
    accounts: string,
    /**
     * The statements, which a POST of a CAMT.053 file imports. 'statements' by default.
     */
    statements: string,
    /**
     * Below a statement, `<statements>/<id>/<path>`: the file it was imported from, which its dialog downloads. 'file' by
     * default.
     */
    statementFile: string,
    /**
     * The transactions, each with what of it is open. 'transactions' by default.
     */
    transactions: string,
    /**
     * Below a transaction, `<transactions>/<id>/<path>`: the matches suggested for it that wait for a decision.
     * 'suggestions' by default.
     */
    transactionSuggestions: string,
    /**
     * The confirmed matches. 'matches' by default.
     */
    matches: string,
    /**
     * Suggests matches again with a POST. 'matches/suggestions' by default.
     */
    suggestions: string,
    /**
     * Below a match, `<matches>/<id>/<path>`: reverses it with a POST. 'reversal' by default.
     */
    reversal: string,
    /**
     * Below the invoicingUrl: the invoices, searched for the ones to match with, and each below it by its id.
     * 'invoices' by default.
     */
    invoices: string,
    /**
     * Below the bookkeepingUrl: the expenses, searched for the ones to match with, and each below it by its id.
     * 'expenses' by default.
     */
    expenses: string,
    /**
     * Below the bookkeepingUrl: the accounts of the books, searched for the ones to match with, and each below it by
     * its id. 'accounts' by default.
     */
    bookkeepingAccounts: string,
    /**
     * Below the bookkeepingUrl: what to ask about the VAT of a payment that is matched with an account of the books.
     * 'vat-payment-question' by default.
     */
    vatPaymentQuestion: string,
    /**
     * Below an invoice, `<invoices>/<id>/<path>`: its pdf, which a match with it downloads. 'pdf' by default.
     */
    invoicePdf: string,
    /**
     * Below the bookkeepingUrl: the receipts of the expenses, each file at `<path>/<id>/<receiptFile>`, which a match
     * with an expense downloads. 'expense-receipts' by default.
     */
    expenseReceipts: string,
    /**
     * Below a receipt of an expense: its file. 'file' by default.
     */
    receiptFile: string
};