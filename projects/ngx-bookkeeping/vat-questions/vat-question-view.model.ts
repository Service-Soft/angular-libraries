import { ExpenseModel, JournalEntryDetailsModel, VatQuestionModel } from 'zibri-contract';

/**
 * An open question about the VAT as the list shows it.
 */
export type VatQuestionView = {
    /**
     * What tells it apart from the others, as long as it is open.
     */
    key: string,
    /**
     * The question of the api.
     */
    question: VatQuestionModel,
    /**
     * What it is about, like 'Entry 4 · 03/10/2026 · Rent March', undefined while that loads and where the message says it.
     */
    title: string | undefined,
    /**
     * The entry it is about, whose meaning for the VAT is asked, undefined for another question.
     */
    entry: JournalEntryDetailsModel | undefined,
    /**
     * The expense it is about, undefined for another question.
     */
    expense: ExpenseModel | undefined,
    /**
     * Whether the user may answer it.
     */
    canAnswer: boolean
};