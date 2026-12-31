/**
 * A value someone else saved while the user changed it as well. Internal to the editor.
 */
export type EntityEditorConflict = {
    /**
     * The key of the value.
     */
    key: string,
    /**
     * The value of the user, which the form keeps.
     */
    mine: unknown,
    /**
     * The value that was saved meanwhile.
     */
    theirs: unknown
};