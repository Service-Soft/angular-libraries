/**
 * Whether to ask before deleting an entity, and the texts of the question. The texts of the dialogs that create and edit
 * entities come from provideEntityFormConfig.
 */
export type EntityDialogConfig = {
    /**
     * The question before deleting an entity, unless it is asked with a title.
     */
    deleteTitle: string,
    /**
     * The text below that question.
     */
    deleteParagraphs: string[],
    /**
     * The button that deletes.
     */
    deleteLabel: string,
    /**
     * The button that keeps the entity.
     */
    keepLabel: string,
    /**
     * Whether deleting asks first. Set it to false where deleting is easy to undo, like in a list of drafts.
     */
    confirmDelete: boolean,
    /**
     * The label of a checkbox the user has to check before they can delete, like 'I know that its invoices are deleted
     * with it'. None by default.
     */
    deleteConfirmation: string | undefined
};