/**
 * The paths of the routes below the baseUrl, `<baseUrl>/<path>`. A report is a pdf at its path with `.pdf` after it, like
 * `reports/balance-sheet.pdf`.
 */
export type BookkeepingPaths = {
    /**
     * The settings of the books, whose currency the amounts are written in. 'settings' by default.
     */
    settings: string,
    /**
     * The accounts. 'accounts' by default.
     */
    accounts: string,
    /**
     * The fiscal years, which a POST adds to and a PATCH of `<path>/<id>` changes. 'fiscal-years' by default.
     */
    fiscalYears: string,
    /**
     * The entries, a page of which a GET loads, and which a POST posts. 'entries' by default.
     */
    entries: string,
    /**
     * Below an entry, `<entries>/<id>/<path>`: reverses it with a POST. 'reversal' by default.
     */
    reversal: string,
    /**
     * Below a fiscal year: the entries proposed before it is closed. 'closing-proposals' by default.
     */
    closingProposals: string,
    /**
     * Below a fiscal year: closes it with a POST. 'closing' by default.
     */
    closing: string,
    /**
     * Below a fiscal year: reopens it with a POST. 'reopening' by default.
     */
    reopening: string,
    /**
     * Below a fiscal year: its export for a tax audit, as a file. 'export' by default.
     */
    export: string,
    /**
     * Below a fiscal year: the forms its balance sheet and its income statement can be shown in. 'statement-forms' by
     * default.
     */
    statementForms: string,
    /**
     * The journal of a range, which downloads as a pdf. 'reports/journal' by default.
     */
    journal: string,
    /**
     * The ledger of an account. 'reports/ledger' by default.
     */
    ledger: string,
    /**
     * The trial balance of a fiscal year. 'reports/trial-balance' by default.
     */
    trialBalance: string,
    /**
     * The balance sheet of a fiscal year. 'reports/balance-sheet' by default.
     */
    balanceSheet: string,
    /**
     * The income statement of a fiscal year. 'reports/income-statement' by default.
     */
    incomeStatement: string
};
