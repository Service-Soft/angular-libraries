/**
 * A suggestion as the matching shows it.
 */
export type MatchSuggestionView = {
    /**
     * The id of its approval request.
     */
    id: string,
    /**
     * What its type of target is called, like 'Invoice'.
     */
    targetType: string,
    /**
     * What it matches, for the reviewer, like 'Match 1190 EUR paid by Example Ltd on 2026-11-11 with the invoice 7'.
     */
    summary: string,
    /**
     * The part of the transaction it matches, formatted.
     */
    amount: string,
    /**
     * How sure the api is of it, like 'Score 75 %', or undefined for a match a user proposed.
     */
    score: string | undefined,
    /**
     * Why the api suggested it, each as the config calls it.
     */
    reasons: string[],
    /**
     * What of its invoice approving it accepts as paid without being paid, formatted, or undefined for none.
     */
    paymentDifference: string | undefined,
    /**
     * Whether it is a match of an account, which a person always confirms.
     */
    needsPerson: boolean,
    /**
     * What screen readers call the button that opens its review.
     */
    reviewLabel: string
};