/**
 * A value someone else saved meanwhile, as its field shows it. Internal to the form.
 */
export type EntityFormConflictView = {
    /**
     * The value, which the button of the field takes.
     */
    value: unknown,
    /**
     * Its text.
     */
    text: string
};