import { ExpenseModel } from 'zibri-contract';

/**
 * An expense as the list shows it.
 */
export type ExpenseView = {
    /**
     * The expense.
     */
    expense: ExpenseModel,
    /**
     * The number of its document.
     */
    documentNumber: string,
    /**
     * The name of its supplier.
     */
    supplier: string,
    /**
     * The day of its document, written in the language of the app.
     */
    documentDate: string,
    /**
     * The day of its document as an ISO date, for the datetime of its time element.
     */
    documentDateIso: string,
    /**
     * The day it is due, written in the language of the app, or undefined for none.
     */
    dueDate: string | undefined,
    /**
     * Its total with VAT, with the currency.
     */
    total: string,
    /**
     * Whether it is a draft, recorded, or a correction.
     */
    status: string,
    /**
     * Whether it is a draft the user may change, record and delete.
     */
    canChange: boolean,
    /**
     * Whether it is recorded and the user may correct it.
     */
    canCorrect: boolean,
    /**
     * The id of its receipt, or undefined for none.
     */
    receiptId: string | undefined,
    /**
     * What screen readers call the button that downloads its receipt.
     */
    receiptLabel: string,
    /**
     * What screen readers call the button that changes it.
     */
    editLabel: string,
    /**
     * What screen readers call the button that records it.
     */
    recordLabel: string,
    /**
     * What screen readers call the button that deletes it.
     */
    deleteLabel: string,
    /**
     * What screen readers call the button that corrects it.
     */
    correctLabel: string
};