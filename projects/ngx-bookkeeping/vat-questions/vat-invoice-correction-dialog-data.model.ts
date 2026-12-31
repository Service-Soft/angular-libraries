import { VatStatementProblem } from 'zibri-contract';

/**
 * What the dialog that corrects an invoice which states its VAT wrongly gets.
 */
export type VatInvoiceCorrectionDialogData = {
    /**
     * The id of the invoice.
     */
    invoiceId: string,
    /**
     * What is wrong with its VAT.
     */
    problem: VatStatementProblem | null,
    /**
     * The currency of the books.
     */
    currency: string,
    /**
     * Why it is asked, the message of the question.
     */
    message: string
};
