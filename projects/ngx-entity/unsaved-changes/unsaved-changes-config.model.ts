/**
 * Whether to ask before changes are lost, and the texts of the question.
 */
export type UnsavedChangesConfig = {
    /**
     * The question.
     */
    title: string,
    /**
     * The text below it.
     */
    paragraphs: string[],
    /**
     * The button that leaves and loses the changes.
     */
    discardLabel: string,
    /**
     * The button that goes back to the changes.
     */
    keepEditingLabel: string,
    /**
     * Whether to ask at all. False lets the user leave and lose the changes right away, like in a part of the app where
     * they are easy to make again.
     */
    ask: boolean
};