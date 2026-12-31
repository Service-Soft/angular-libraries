/**
 * The texts of the journal, to translate them.
 */
export type BookkeepingJournalLabels = {
    /**
     * The option of the account filter that shows the entries of every account.
     */
    allAccounts: string,
    /**
     * The hint of the period filter, which shows every entry while it is empty.
     */
    periodHint: string,
    /**
     * What the journal says when no entry matches the filters.
     */
    noEntries: string,
    /**
     * What screen readers call the pagination of the journal.
     */
    pages: string,
    /**
     * What screen readers call the table of the lines of an entry.
     */
    lines: (sequence: number) => string,
    /**
     * The sum of the debits of every entry that matches the filters, only of its lines on the account of the filter.
     */
    totalDebit: string,
    /**
     * The sum of the credits of every entry that matches the filters, only of its lines on the account of the filter.
     */
    totalCredit: string,
    /**
     * The button that reverses an entry.
     */
    reverse: string,
    /**
     * What screen readers call the button that reverses an entry.
     */
    reverseEntry: (sequence: number) => string,
    /**
     * The badge of a reversal whose entry is on the same page of the journal.
     */
    reversalOf: (sequence: number) => string,
    /**
     * The badge of a reversal whose entry is not on the same page.
     */
    reversal: string,
    /**
     * The badge of an entry that was reversed, whose reversal is on the same page.
     */
    reversedBy: (sequence: number) => string,
    /**
     * The badge of an entry that was reversed, whose reversal is not on the same page.
     */
    reversedEntry: string,
    /**
     * What the journal says once it reversed an entry.
     */
    reversed: (sequence: number, reversal: number) => string,
    /**
     * The heading of the dialog that reverses an entry.
     */
    reversalTitle: (sequence: number) => string,
    /**
     * What the dialog says about reversing.
     */
    reversalText: string,
    /**
     * The input of the day the reversal is booked on.
     */
    reversalPostingDate: string,
    /**
     * The hint below the day of the reversal.
     */
    reversalPostingDateHint: string,
    /**
     * The input of why the entry is reversed, the text of the reversal.
     */
    reversalReason: string,
    /**
     * The hint below the reason.
     */
    reversalReasonHint: string,
    /**
     * The button of the dialog that reverses the entry.
     */
    confirmReversal: string,
    /**
     * The receipts of an entry, which show while the api keeps them.
     */
    receipts: string,
    /**
     * The button that uploads a receipt of an entry.
     */
    addReceipt: string,
    /**
     * What screen readers call that button.
     */
    addReceiptTo: (sequence: number) => string,
    /**
     * The button that removes a receipt from an entry.
     */
    removeReceipt: string,
    /**
     * What screen readers call that button, with the name of the receipt.
     */
    removeReceiptOf: (name: string) => string,
    /**
     * The button that uploads the proof that the goods of an entry arrived or left.
     */
    addDeliveryProof: string,
    /**
     * What screen readers call that button.
     */
    addDeliveryProofTo: (sequence: number) => string,
    /**
     * The badge of a receipt that is such a proof.
     */
    deliveryProof: string,
    /**
     * The button that says that a receipt is such a proof.
     */
    markDeliveryProof: string,
    /**
     * What screen readers call that button, with the name of the receipt.
     */
    markDeliveryProofOf: (name: string) => string,
    /**
     * The button that says that a receipt is no such proof after all.
     */
    unmarkDeliveryProof: string,
    /**
     * What screen readers call that button, with the name of the receipt.
     */
    unmarkDeliveryProofOf: (name: string) => string,
    /**
     * What it says once such a proof is uploaded.
     */
    deliveryProofAdded: (sequence: number) => string,
    /**
     * What it says once a receipt is one.
     */
    deliveryProofMarked: (name: string) => string,
    /**
     * What it says once a receipt is none.
     */
    deliveryProofUnmarked: (name: string) => string,
    /**
     * The document of an entry an expense posted, its receipt, with the number of the document of the expense.
     */
    expenseDocument: (documentNumber: string) => string,
    /**
     * What it says once a receipt is uploaded.
     */
    receiptAdded: (sequence: number) => string,
    /**
     * What it says once a receipt is removed.
     */
    receiptRemoved: (sequence: number) => string
};