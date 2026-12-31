import { VatQuestionKind, VatQuestionModel, VatStatementProblem } from 'zibri-contract';

/**
 * What an open question about the VAT is answered by. Only used by the open questions.
 */
export abstract class VatQuestionUtilities {
    /**
     * Whether saying what its entry means for the VAT answers it: the question that asks for that, and the one about an
     * invoice whose reason for no VAT is unclear, as the entry can say that it is exempt.
     * @param question - The question.
     * @returns True for a question whose entry is described.
     */
    static isAnsweredByEntry({ kind, statementProblem, entryId }: VatQuestionModel): boolean {
        return entryId != undefined && (
            kind === VatQuestionKind.RECORDS
            || (kind === VatQuestionKind.INVOICE_VAT && statementProblem === VatStatementProblem.REASON_UNCLEAR)
        );
    }
}
