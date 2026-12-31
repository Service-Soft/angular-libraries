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
     * What shows next to the buttons while the form saves, which screen readers announce, like 'Saving…'. A table or
     * a dialog of an entity whose saving takes a while says what happens instead, like 'Testing the connection…'.
     */
    savingLabel: string,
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
     * What a field says of a value someone else saved meanwhile, where the user changed the value as well, by its text,
     * which is empty for no value.
     */
    conflictLabel: (text: string) => string,
    /**
     * The button at a value someone else saved meanwhile, which takes it.
     */
    useTheirsLabel: string,
    /**
     * Whether the editor asks before it creates an entity.
     */
    confirmCreate: boolean,
    /**
     * Whether the editor asks before it saves the changes of an entity.
     */
    confirmSave: boolean,
    /**
     * Whether Cancel of the form of an action asks before the values the user changed are lost, unless the action says
     * otherwise with `confirmDiscard` of its form. The question is the one of provideUnsavedChangesConfig.
     */
    confirmDiscardActionForm: boolean,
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
    confirmCancelLabel: string,
    /**
     * Whether a message at the bottom of the screen, which screen readers announce, says that an entity was created,
     * saved or deleted, for a change the page doesn't show by itself. False by default.
     */
    notifyChanges: boolean,
    /**
     * The message once an entity was created, with notifyChanges.
     */
    createdMessage: string,
    /**
     * The message once the changes of an entity were saved, with notifyChanges.
     */
    savedMessage: string,
    /**
     * The message once an entity was deleted, with notifyChanges.
     */
    deletedMessage: string
};