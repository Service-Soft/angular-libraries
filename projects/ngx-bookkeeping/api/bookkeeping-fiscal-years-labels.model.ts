/**
 * The texts of the fiscal years, to translate them.
 */
export type BookkeepingFiscalYearsLabels = {
    /**
     * The input of the first day of a fiscal year.
     */
    start: string,
    /**
     * The input of the last day of a fiscal year.
     */
    end: string,
    /**
     * The heading of adding a fiscal year, and its button.
     */
    add: string,
    /**
     * The hint below the first day of the first fiscal year.
     */
    firstStartHint: string,
    /**
     * What adding says about the first day of a fiscal year after another.
     */
    nextStart: (day: string) => string,
    /**
     * The hint below the last day of the first fiscal year.
     */
    firstEndHint: string,
    /**
     * The hint below the last day of an open fiscal year in the dialog that changes it.
     */
    changeEndHint: string,
    /**
     * The hint below the last day of an open fiscal year another one follows, which keeps its end.
     */
    followedEndHint: string,
    /**
     * What the closing says while the fiscal year hasn't ended yet, with the first day it can be closed on.
     * @param day - The day after its end, written in the format of the books.
     * @returns The text.
     */
    notEndedYet: (day: string) => string,
    /**
     * What the table of the fiscal years is called.
     */
    list: string,
    /**
     * The column of whether a fiscal year is open or closed.
     */
    status: string,
    /**
     * The status of a fiscal year that isn't closed.
     */
    open: string,
    /**
     * The status of a closed fiscal year.
     */
    closed: string,
    /**
     * The action of a row that changes an open fiscal year in a dialog.
     */
    edit: string,
    /**
     * The heading of the dialog that changes a fiscal year, with what it is called.
     */
    editTitle: (fiscalYear: string) => string,
    /**
     * The button that saves the changes of a fiscal year.
     */
    save: string,
    /**
     * The heading of what the statements of a fiscal year need beside the books.
     */
    details: string,
    /**
     * The input of the note below the balance sheet.
     */
    balanceSheetNote: string,
    /**
     * The hint below the note.
     */
    balanceSheetNoteHint: string,
    /**
     * The group of the values the conformances applying ask of a fiscal year, with a group per conformance inside.
     */
    conformanceValues: string,
    /**
     * The group of the accounts the conformances applying ask of the posting rules, with a group per conformance inside.
     */
    conformanceAccounts: string,
    /**
     * What the view says about a closed fiscal year, with the day it was closed on.
     */
    closedNote: (day: string) => string,
    /**
     * What the view says about the entries proposed before closing.
     */
    proposalsText: string,
    /**
     * What the view says when nothing is proposed.
     */
    noProposals: string,
    /**
     * What the view says when the proposals couldn't be loaded.
     */
    proposalsFailed: string,
    /**
     * The name of who proposes an entry, with the name of its conformance as it shows.
     */
    proposedBy: (conformance: string) => string,
    /**
     * What screen readers call the table of the lines of a proposed entry, with its text.
     */
    proposalLines: (text: string) => string,
    /**
     * The button that posts a proposed entry.
     */
    postProposal: string,
    /**
     * What screen readers call the button that posts a proposed entry, with its text.
     */
    postProposalOf: (text: string) => string,
    /**
     * What the view says once it posted a proposed entry.
     */
    proposalPosted: (sequence: number) => string,
    /**
     * The select of the account the result of the year is carried into.
     */
    resultAccount: string,
    /**
     * The hint below the result account.
     */
    resultAccountHint: string,
    /**
     * The button that closes the fiscal year.
     */
    close: string,
    /**
     * What the view says once it closed a fiscal year, with it and the one after it.
     */
    closedResult: (fiscalYear: string, nextFiscalYear: string) => string,
    /**
     * The button that reopens a closed fiscal year, and the one confirming it in its dialog.
     */
    reopen: string,
    /**
     * The heading of the dialog that reopens a fiscal year, with what it is called.
     */
    reopenTitle: (fiscalYear: string) => string,
    /**
     * What reopening does.
     */
    reopenText: string,
    /**
     * What reopening keeps.
     */
    reopenKeptText: string,
    /**
     * The input of why the fiscal year is reopened.
     */
    reopenReason: string,
    /**
     * The hint below that input.
     */
    reopenReasonHint: string,
    /**
     * What the dialog says about a fiscal year whose E-Bilanz is filed.
     */
    reopenFiledNote: string,
    /**
     * The checkbox that the reopening corrects the filed E-Bilanz, required for a fiscal year whose E-Bilanz is filed.
     */
    forCorrection: string,
    /**
     * The checkbox that the reopening corrects filed accounts, while the app doesn't know whether they are filed.
     */
    forCorrectionUnknown: string,
    /**
     * What the view says once it reopened a fiscal year, with what it is called.
     */
    reopened: (fiscalYear: string) => string,
    /**
     * The heading of the export for a tax audit.
     */
    export: string,
    /**
     * What the view says about the export.
     */
    exportText: string,
    /**
     * The input of whether the export holds the documents.
     */
    withDocuments: string,
    /**
     * The hint below that input.
     */
    withDocumentsHint: string,
    /**
     * What the view says about exporting an open fiscal year.
     */
    exportOpenHint: string,
    /**
     * The button that downloads the export.
     */
    downloadExport: string,
    /**
     * What screen readers read while the export downloads.
     */
    exporting: string,
    /**
     * The checkboxes of the conformances that apply beside those of the legal form.
     */
    additionalConformances: string,
    /**
     * The hint of those checkboxes.
     */
    additionalConformancesHint: string,
    /**
     * What screen readers call the steps of adding a fiscal year.
     */
    creationSteps: string,
    /**
     * The step of the period of the fiscal year.
     */
    periodStep: string,
    /**
     * The step of the company and the rules of the law the books are held to.
     */
    companyStep: string,
    /**
     * The heading of the rules that apply by the legal form.
     */
    derivedConformances: string,
    /**
     * What the view says about those rules.
     */
    derivedConformancesHint: string,
    /**
     * What the view says about the posting rules proposed for a new fiscal year.
     */
    postingRulesProposedText: string,
    /**
     * What the view says while what a fiscal year needs couldn't be loaded.
     */
    requirementsFailed: string,
    /**
     * What the view says while the fiscal year needs a value of one of some fields, with what they are called.
     */
    requirementUnmet: (fields: string) => string,
    /**
     * The word between the fields of which one needs a value, like "or".
     */
    or: string,
    /**
     * The heading of the posting rules.
     */
    postingRules: string,
    /**
     * What the view says about the posting rules.
     */
    postingRulesText: string,
    /**
     * What the view says while a fiscal year has no posting rules.
     */
    noPostingRules: string,
    /**
     * The account the receivables of invoices are posted on.
     */
    receivablesAccount: string,
    /**
     * The account the payables of expenses are posted on.
     */
    payablesAccount: string,
    /**
     * The revenue accounts by VAT category and rate.
     */
    revenueAccounts: string,
    /**
     * The purchase accounts of self-billed invoices by VAT category and rate.
     */
    purchaseAccounts: string,
    /**
     * What the purchase accounts are for in more detail, in the tip of the info button beside them.
     */
    purchaseAccountsHint: string,
    /**
     * The accounts of the output tax by rate.
     */
    outputTaxAccounts: string,
    /**
     * The accounts of the input tax by rate.
     */
    inputTaxAccounts: string,
    /**
     * The accounts of the output tax by rate that isn't owed yet.
     */
    outputTaxNotDueAccounts: string,
    /**
     * What the info button of the accounts of the output tax that isn't owed yet says.
     */
    outputTaxNotDueAccountsHint: string,
    /**
     * The accounts of the input tax by rate that isn't deducted yet.
     */
    inputTaxNotDueAccounts: string,
    /**
     * What the info button of the accounts of the input tax that isn't deducted yet says.
     */
    inputTaxNotDueAccountsHint: string,
    /**
     * The accounts VAT is settled with the tax office on.
     */
    vatSettlementAccounts: string,
    /**
     * What the hint of the accounts VAT is settled on says.
     */
    vatSettlementAccountsHint: string,
    /**
     * The accounts of the payment differences by rate.
     */
    paymentDifferenceAccounts: string,
    /**
     * The accounts of the bad debts by rate.
     */
    badDebtAccounts: string,
    /**
     * The account of what is paid of an invoice written off.
     */
    badDebtRecoveryAccount: string,
    /**
     * The account of what paying something in another currency costs more than it was recorded at.
     */
    exchangeLossAccount: string,
    /**
     * The account of what paying something in another currency costs less than it was recorded at.
     */
    exchangeGainAccount: string,
    /**
     * The account the depreciation of the fixed assets is posted on.
     */
    depreciationAccount: string,
    /**
     * The account the book value of a fixed asset disposed of is posted on.
     */
    fixedAssetDisposalAccount: string,
    /**
     * The account the write-downs of the fixed assets are posted on.
     */
    fixedAssetWriteDownAccount: string,
    /**
     * The account the write-ups of the fixed assets are posted on.
     */
    fixedAssetWriteUpAccount: string,
    /**
     * The accounts of the fixed assets of some asset accounts.
     */
    fixedAssetAccounts: string,
    /**
     * What the info button of the accounts of the fixed assets of some asset accounts says.
     */
    fixedAssetAccountsHint: string,
    /**
     * The input of the asset accounts of a rule.
     */
    assetAccounts: string,
    /**
     * The input of the account of the depreciation of a rule.
     */
    depreciation: string,
    /**
     * The input of the account of the write-downs of a rule.
     */
    writeDowns: string,
    /**
     * The input of the account of the write-ups of a rule.
     */
    writeUps: string,
    /**
     * The accounts of the books of the bank accounts.
     */
    bankAccounts: string,
    /**
     * The input of the VAT category of a rule.
     */
    vatCategory: string,
    /**
     * The input of the VAT rate of a rule.
     */
    vatRate: string,
    /**
     * The input of the bank account of a rule.
     */
    bankAccount: string,
    /**
     * What the info button of the bank accounts of the posting rules says while the app has none, which no rule can be
     * added for.
     */
    noBankAccounts: string,
    /**
     * What a revenue account is the one of only, for something sold without VAT.
     */
    saleKind: string,
    /**
     * The hint below it, that an account without is the one of everything else.
     */
    saleKindHint: string,
    /**
     * The VAT categories of EN 16931 by their code, like `S` for the standard rate, with what each is called.
     */
    vatCategories: Record<string, string>,
    /**
     * The button that adds a rule to a list, with the list.
     */
    addRuleTo: (list: string) => string,
    /**
     * What a list without rules shows.
     */
    noRules: string
};