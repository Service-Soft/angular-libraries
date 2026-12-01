/**
 * The texts of matching a transaction, to translate them.
 */
export type BankMatchingLabels = {
    /**
     * What of the transaction is open, of its whole amount.
     */
    open: (open: string, amount: string) => string,
    /**
     * What the view says about a transaction that is matched in full.
     */
    matchedInFull: string,
    /**
     * The heading of the suggestions waiting for a decision.
     */
    suggestions: string,
    /**
     * What the view says when no suggestion waits for a decision.
     */
    noSuggestions: string,
    /**
     * How sure the api is of a suggestion, like 'Score 75 %'.
     */
    score: (score: string) => string,
    /**
     * The header of the reasons of a suggestion.
     */
    reasons: string,
    /**
     * The part of an invoice approving a suggestion accepts as paid without being paid.
     */
    paymentDifference: string,
    /**
     * The badge of a match of an account, which a person always confirms.
     */
    needsPerson: string,
    /**
     * Why a match of an account waits for a person.
     */
    needsPersonHint: string,
    /**
     * The button that opens the review of a suggestion.
     */
    review: string,
    /**
     * What screen readers call the button that opens the review of a suggestion.
     */
    reviewOf: (summary: string) => string,
    /**
     * The button that closes the review.
     */
    closeReview: string,
    /**
     * The button that has the api suggest matches again.
     */
    suggestAgain: string,
    /**
     * What the view says once the api suggested matches again.
     */
    suggested: string,
    /**
     * The heading of the form that proposes a match of the user.
     */
    manual: string,
    /**
     * The select of what the transaction is matched with.
     */
    targetType: string,
    /**
     * The hint below the target.
     */
    targetHint: string,
    /**
     * The hint below the amount, with what of the transaction is open.
     */
    amountHint: (open: string) => string,
    /**
     * The input of why the user proposes the match.
     */
    reason: string,
    /**
     * The hint below the reason.
     */
    reasonHint: string,
    /**
     * The button that proposes the match.
     */
    propose: string,
    /**
     * What the view says once it proposed a match.
     */
    proposed: string
};
