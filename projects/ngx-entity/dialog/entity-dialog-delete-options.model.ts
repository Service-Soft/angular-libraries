/**
 * What the question before deleting an entity says, instead of the texts of provideEntityDialogConfig.
 */
export type EntityDialogDeleteOptions<T> = {
    /**
     * The question, or a function of the entity that makes it, like `task => \`Delete "${task.title}"?\``.
     */
    title?: string | ((entity: T) => string),
    /**
     * The text below the question, or a function of the entity that makes it, like what else is deleted with it.
     */
    paragraphs?: string[] | ((entity: T) => string[])
};