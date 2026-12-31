/**
 * A problem a rule of the entity, or of an object of an array of it that shows as rows, finds.
 */
export type EntityFormRuleProblem = {
    /**
     * The path of the value it is about, like 'lines.0.debit', or undefined for the entity as a whole.
     */
    property: string | undefined,
    /**
     * What is wrong.
     */
    message: string
};