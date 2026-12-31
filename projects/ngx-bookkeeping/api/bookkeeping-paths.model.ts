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
     * Below a fiscal year: the equity account proposed for its result when it is closed. 'closing-result-account' by
     * default.
     */
    closingResultAccount: string,
    /**
     * Below a fiscal year: closes it with a POST. 'closing' by default.
     */
    closing: string,
    /**
     * Below a fiscal year: records with a POST that its annual statement was started. 'annual-statement' by default.
     */
    annualStatementStart: string,
    /**
     * Below a fiscal year: what it needs and what applies to it, with a POST. 'requirements' by default.
     */
    fiscalYearRequirements: string,
    /**
     * Below a fiscal year: reopens it with a POST. 'reopening' by default.
     */
    reopening: string,
    /**
     * Below a fiscal year: its export for a tax audit, as a file. 'export' by default.
     */
    export: string,
    /**
     * Below a fiscal year: what the conformances ask of it once it is closed, like filing its E-Bilanz. 'obligations' by
     * default.
     */
    obligations: string,
    /**
     * The obligations of the api with actions of their conformance, like the E-Bilanz, which
     * provideAnnualStatementObligationActions checks at startup. 'obligation-kinds' by default.
     */
    obligationKinds: string,
    /**
     * What the conformances of the fiscal year the current day falls in warn of, like the revenue of a small business
     * nearing its limit. 'warnings' by default.
     */
    warnings: string,
    /**
     * Below a fiscal year: the expenses and invoices dated inside it that are drafts still. 'drafts' by default.
     */
    drafts: string,
    /**
     * Below an obligation, `<fiscalYears>/<id>/<obligations>/<conformance>/<name>/<path>`: records one fulfilled by hand
     * as done with a PUT, and as not done again with a DELETE. 'fulfillment' by default.
     */
    fulfillment: string,
    /**
     * Below an obligation, `<fiscalYears>/<id>/<obligations>/<conformance>/<name>/<path>`: the document its conformance
     * writes for it, like the balance sheet to deposit, in one of its `documentForms`. 'document' by default.
     */
    document: string,
    /**
     * Below an obligation, `<fiscalYears>/<id>/<obligations>/<conformance>/<name>/<path>`: how to fill in its forms by
     * hand, for one with `fillIn`, like a tax return in Mein ELSTER. 'fill-in' by default.
     */
    fillIn: string,
    /**
     * Below an obligation, `<fiscalYears>/<id>/<obligations>/<conformance>/<name>/<path>`: its file in the format of one of
     * its `exporters`, to file it with another program. 'export' by default.
     */
    obligationExport: string,
    /**
     * Below an obligation, `<fiscalYears>/<id>/<obligations>/<conformance>/<name>/<path>`: records a notice of the tax
     * office for one with `assessment`, like the tax return, with a POST, and below it by the day of a notice, like
     * `2026-06-01`, deletes one that posted nothing with a DELETE. 'assessments' by default.
     */
    assessments: string,
    /**
     * Below an obligation, `<fiscalYears>/<id>/<obligations>/<conformance>/<name>/<path>`: keeps the document of a notice
     * of the tax office, like its pdf or the scan of a page, which a POST uploads as the `file` of a multipart body with
     * the `assessedOn` of the notice. And at the root, the documents kept, below each `<assessmentDocumentFile>`, its file
     * a GET downloads. 'assessment-documents' by default.
     */
    assessmentDocuments: string,
    /**
     * Below a document of a notice: its file, which a GET downloads. 'file' by default.
     */
    assessmentDocumentFile: string,
    /**
     * Below a fiscal year: the forms its balance sheet and its income statement can be shown in. 'statement-forms' by
     * default.
     */
    statementForms: string,
    /**
     * Below the fiscal years: the one to add next, prefilled, with what it needs, with a POST. 'proposal' by default.
     */
    fiscalYearProposal: string,
    /**
     * The posting rule sets of the fiscal years, which a GET finds by `fiscalYearId`, a POST adds to and a PUT of
     * `<path>/<id>` replaces the rules of. 'posting-rule-sets' by default.
     */
    postingRuleSets: string,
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
    incomeStatement: string,
    /**
     * The revenue, the expenses and the result of each month of a fiscal year, which the overview shows.
     * 'reports/monthly-results' by default.
     */
    monthlyResults: string,
    /**
     * The expenses, a page of which a GET loads and which a POST enters as a draft. A PUT of `<path>/<id>` changes a
     * draft and a DELETE deletes it. 'expenses' by default.
     */
    expenses: string,
    /**
     * Below an expense: records it with a POST, which posts it. 'recording' by default.
     */
    recording: string,
    /**
     * Below an expense: corrects it with a POST of the expense that replaces it. 'correction' by default.
     */
    correction: string,
    /**
     * Below an expense: assigns it to a supplier of the app, or to none, with a PUT, which the api may not offer.
     * 'supplier' by default.
     */
    supplier: string,
    /**
     * The receipts of the expenses, which a POST uploads as the `file` of a multipart body. 'expense-receipts' by
     * default.
     */
    receipts: string,
    /**
     * Below the receipts of the expenses: the expense an e-invoice would state, which a POST reads from the `file` of a
     * multipart body without keeping it. 'proposal' by default.
     */
    receiptProposal: string,
    /**
     * Below an entry, `<entries>/<id>/<path>`: its receipts, which a POST uploads as the `file` of a multipart body, a
     * PUT of `<path>/<receipt id>` links and a DELETE of it removes. And at the root, every receipt, of an expense or an
     * entry, below each `<receiptFile>` its file a GET downloads. 'receipts' by default.
     */
    entryReceipts: string,
    /**
     * Below a receipt: its file, which a GET downloads. 'file' by default.
     */
    receiptFile: string,
    /**
     * The fixed assets, which a GET reads a page of and a POST records one of, below each id `<correction>`, which
     * corrects it. 'fixed-assets' by default, where the app mounts the routes of the fixed assets below the baseUrl.
     */
    fixedAssets: string,
    /**
     * Below the fixed assets: an asset prefilled from a recorded expense, which a GET with its `expenseId` reads.
     * 'proposal' by default.
     */
    fixedAssetProposal: string,
    /**
     * Below a fixed asset: the months it depreciates in, which a GET reads. 'schedule' by default.
     */
    schedule: string,
    /**
     * Below a fixed asset: disposes of it with a POST of its day. 'disposal' by default.
     */
    disposal: string,
    /**
     * Below a fixed asset: its write-downs and write-ups, which a GET reads and a POST records one of. 'value-changes' by
     * default.
     */
    valueChanges: string,
    /**
     * Below a write-down or a write-up of a fixed asset, or below its disposal: undoes it with a POST. 'cancellation' by default.
     */
    cancellation: string,
    /**
     * Below the settings: what choosing a VAT method would do, which a POST of it answers. 'vat-method-preview' by default.
     */
    vatMethodPreview: string,
    /**
     * The open questions about the VAT, which a GET reads. 'vat-questions' by default.
     */
    vatQuestions: string,
    /**
     * Below an entry: what it means for the VAT, which a POST answers a question with. 'vat-records' by default.
     */
    vatRecords: string,
    /**
     * What to ask about an amount of an expense without VAT, which a GET reads. 'vat-purchase-question' by default.
     */
    vatPurchaseQuestion: string,
    /**
     * The accounts whose VAT says what was bought, which a GET reads. 'vat-purchase-accounts' by default.
     */
    vatPurchaseAccounts: string,
    /**
     * The accounts by which an entry needs to say what the VAT of something bought is, which a GET reads.
     * 'vat-payment-accounts' by default.
     */
    vatPaymentAccounts: string,
    /**
     * What may be sold without VAT although it isn't exempt, which a GET reads. 'vat-uncharged-kinds' by default.
     */
    vatUnchargedKinds: string,
    /**
     * What was sold with VAT or exempt from it that a return states apart, which a GET reads. 'vat-stated-kinds' by default.
     */
    vatStatedKinds: string,
    /**
     * Below an expense: what its VAT depends on and it doesn't say yet, which a PUT answers a question with. 'vat-answer' by
     * default.
     */
    vatAnswer: string,
    /**
     * What a currency is worth on a day, which a GET reads. 'exchange-rate' by default.
     */
    exchangeRate: string,
    /**
     * The invoices, below each id `<vatReplacement>`. 'invoices' by default.
     */
    invoices: string,
    /**
     * Below an invoice: which cancelled invoices it replaces, which a PUT answers a question with. 'vat-replacement' by default.
     */
    vatReplacement: string,
    /**
     * What to ask about an item of an invoice, which a GET reads, and below an invoice, what to ask about its items that charge
     * no VAT. 'vat-sale-question' by default.
     */
    vatSaleQuestion: string,
    /**
     * Below an invoice: what was sold with those items, which a PUT answers a question with. 'vat-sale-answer' by default.
     */
    vatSaleAnswer: string,
    /**
     * Below an invoice or an entry: the VAT ID its customer told later, which a PUT answers a question with. 'vat-number' by
     * default.
     */
    vatNumber: string,
    /**
     * The checks of the VAT IDs of customers. 'vat-number-checks' by default.
     */
    vatNumberChecks: string,
    /**
     * Below such a check: why the customer is a business although it says otherwise, which a PUT answers a question with.
     * 'explanation' by default.
     */
    vatNumberExplanation: string,
    /**
     * Below the settings: the changes of the VAT method the company needs to make or may make, which a GET reads.
     * 'vat-method-offers' by default.
     */
    vatMethodOffers: string,
    /**
     * Below an invoice: issues another one in place of it that states its VAT rightly, with a POST. 'vat-correction' by default.
     */
    vatCorrection: string,
    /**
     * Below an invoice: what that other one would state, which a POST answers. 'vat-correction-preview' by default.
     */
    vatCorrectionPreview: string,
    /**
     * The list of the input tax to correct. 'input-tax-objects' by default.
     */
    inputTaxObjects: string,
    /**
     * Below the list of the input tax to correct: what the books know of a fixed asset or an expense, which a GET with its
     * `fixedAssetId` or `expenseId` reads. 'proposal' by default.
     */
    inputTaxObjectProposal: string
};