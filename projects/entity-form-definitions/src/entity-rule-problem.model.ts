/**
 * A problem a rule shared by the api and the frontend finds with an entity, like debits and credits that differ. It
 * has no text, as neither has the translations of the other: each app gives its code a message with `translate` of
 * the callback set, from the values of the problem.
 */
export type EntityRuleProblem<T> = {
    /**
     * The property the problem is with, which shows it at its field. Left out for the entity as a whole.
     */
    property?: keyof T & string,
    /**
     * What kind of problem it is, like 'unbalanced', which the messages are keyed by.
     */
    code: string,
    /**
     * What the message of the code needs to know, like `{ difference: 12.5 }`.
     */
    values?: Readonly<Record<string, unknown>>
};