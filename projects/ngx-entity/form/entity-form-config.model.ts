/**
 * The texts of entity forms, and of the dialogs and pages they are in.
 */
export type EntityFormConfig = {
    /**
     * The label of a tab none of whose properties names it with `position.tabName`.
     */
    tabLabel: (tab: number) => string,
    /**
     * The heading of a dialog or page that creates an entity, unless it has a title of its own.
     */
    createTitle: string,
    /**
     * The heading of a dialog or page that edits an entity, unless it has a title of its own.
     */
    editTitle: string,
    /**
     * The heading of a dialog or page that only shows an entity the user may not change, unless it has a title of its
     * own.
     */
    viewTitle: string,
    /**
     * The button that saves.
     */
    saveLabel: string,
    /**
     * The button that leaves without saving.
     */
    cancelLabel: string,
    /**
     * The button that leaves an entity the user may not change.
     */
    closeLabel: string,
    /**
     * The button at the top of a page that goes back, whether the user only looked or changed something.
     */
    backLabel: string,
    /**
     * What the back button of a page says to screen readers next to its warning, while there are unsaved changes.
     */
    unsavedChangesLabel: string,
    /**
     * The button that deletes the entity, after asking.
     */
    deleteLabel: string,
    /**
     * What screen readers call the button at the heading that opens the menu of the actions of the entity.
     */
    actionsLabel: string,
    /**
     * The button that lists the fields the user changed, by how many they are, like '2 changes'.
     */
    changesLabel: (count: number) => string,
    /**
     * The heading of the list of the fields the user changed.
     */
    changesTitle: string,
    /**
     * Whether the editor asks before it creates an entity.
     */
    confirmCreate: boolean,
    /**
     * Whether the editor asks before it saves the changes of an entity.
     */
    confirmSave: boolean,
    /**
     * The question before creating an entity.
     */
    confirmCreateTitle: string,
    /**
     * The question before saving the changes of an entity.
     */
    confirmSaveTitle: string,
    /**
     * The text below either question.
     */
    confirmParagraphs: string[],
    /**
     * The button of either question that doesn't save.
     */
    confirmCancelLabel: string
};