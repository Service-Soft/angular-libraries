/**
 * The texts of the fiscal years, to translate them.
 */
export type BookkeepingFiscalYearsLabels = {
    /**
     * The label of the table of the fiscal years.
     */
    fiscalYears: string,
    /**
     * The header of the first day of a fiscal year.
     */
    start: string,
    /**
     * The header of the last day of a fiscal year.
     */
    end: string,
    /**
     * The header of whether a fiscal year is closed.
     */
    status: string,
    /**
     * The status of an open fiscal year.
     */
    open: string,
    /**
     * The status of a closed fiscal year, with the day it was closed on.
     */
    closedOn: (day: string) => string,
    /**
     * The heading of a fiscal year, with what it is called.
     */
    fiscalYear: (fiscalYear: string) => string,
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
     * The hint below the last day of a fiscal year after another, with the day it ends on when the input is empty, a
     * year after its start.
     */
    nextEndHint: (day: string) => string,
    /**
     * What the view says once it added a fiscal year.
     */
    added: (fiscalYear: string) => string,
    /**
     * The heading of what the statements of a fiscal year need beside the books.
     */
    details: string,
    /**
     * The input of the average number of employees.
     */
    averageEmployees: string,
    /**
     * The hint below the average number of employees.
     */
    averageEmployeesHint: string,
    /**
     * The input of the note below the balance sheet.
     */
    balanceSheetNote: string,
    /**
     * The hint below the note.
     */
    balanceSheetNoteHint: string,
    /**
     * The select of what the company was before the first fiscal year of the books.
     */
    before: string,
    /**
     * The hint below that select.
     */
    beforeHint: string,
    /**
     * The option of a company founded in the first fiscal year of the books.
     */
    founded: string,
    /**
     * The button that saves the details.
     */
    save: string,
    /**
     * What the view says once it saved the details.
     */
    saved: string,
    /**
     * What the view says about a closed fiscal year, with the day it was closed on.
     */
    closedNote: (day: string) => string,
    /**
     * The heading of closing a fiscal year.
     */
    closing: string,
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
    exporting: string
};
