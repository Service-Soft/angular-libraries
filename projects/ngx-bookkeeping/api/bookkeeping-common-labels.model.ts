/**
 * The texts several views of the books show, to translate them.
 */
export type BookkeepingCommonLabels = {
    /**
     * The select of the fiscal year.
     */
    fiscalYear: string,
    /**
     * The input of the days a report covers.
     */
    period: string,
    /**
     * The first day of the period.
     */
    periodStart: string,
    /**
     * The last day of the period.
     */
    periodEnd: string,
    /**
     * The hint below the period.
     */
    periodHint: string,
    /**
     * An account of the books.
     */
    account: string,
    /**
     * The debit side, like the header of its column.
     */
    debit: string,
    /**
     * The credit side, like the header of its column.
     */
    credit: string,
    /**
     * A balance.
     */
    balance: string,
    /**
     * What a balance on the debit side shows after its amount, like 'Dr'. Screen readers read the debit label instead.
     */
    debitSide: string,
    /**
     * What a balance on the credit side shows after its amount, like 'Cr'. Screen readers read the credit label instead.
     */
    creditSide: string,
    /**
     * The row of the sums of a report.
     */
    total: string,
    /**
     * The day an entry is booked on.
     */
    postingDate: string,
    /**
     * The day of the document an entry is booked from.
     */
    documentDate: string,
    /**
     * The number of the document an entry is booked from.
     */
    documentReference: string,
    /**
     * What an entry booked.
     */
    text: string,
    /**
     * The header of the entries of a report.
     */
    entry: string,
    /**
     * An entry by its number in its fiscal year.
     */
    entryNumber: (sequence: number) => string,
    /**
     * The button that saves a report as a pdf.
     */
    downloadPdf: string,
    /**
     * What a view says when a file couldn't be downloaded.
     */
    downloadFailed: string,
    /**
     * What screen readers read while a view loads.
     */
    loading: string,
    /**
     * What a view says when the books couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * What a view says when the books have no fiscal year yet.
     */
    noFiscalYears: string,
    /**
     * What a view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string,
    /**
     * The button that cancels a dialog.
     */
    cancel: string
};
