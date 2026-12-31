/**
 * A problem the rule of an entity found with it, translated, like debits and credits that differ: the
 * `EntityRuleProblem` of the rule, with the message `translate` of the callback set gave its code.
 */
export type EntityProblem<T, M extends string = string> = {
    /**
     * The property the problem is with, which shows it at its field. Left out for the entity as a whole.
     */
    property?: keyof T & string,
    /**
     * What kind of problem it is, like 'unbalanced'.
     */
    code: string,
    /**
     * The problem, as the user reads it, in the language of the app that translated it.
     */
    message: M
};