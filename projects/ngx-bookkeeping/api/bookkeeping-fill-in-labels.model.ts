/**
 * The texts of the guide to filling in the forms of an obligation by hand, like a tax return in Mein ELSTER, which the
 * annual statement opens for an obligation with `fillIn`, to translate them. The forms, fields and checks come from the
 * api, in the language of the forms.
 */
export type BookkeepingFillInLabels = {
    /**
     * The button of the obligation that opens the guide.
     */
    fillIn: string,
    /**
     * The accessible name of that button, with what the obligation asks, as several show.
     */
    fillInOf: (obligation: string) => string,
    /**
     * The heading of the warning of the api, what to mind before relying on the values.
     */
    warning: string,
    /**
     * The line of the form a field is on.
     */
    line: (line: string) => string,
    /**
     * In place of the line of a value the forms ask for, whose line the api doesn't know.
     */
    lineUnknown: string,
    /**
     * The number of a field, its Kennzahl.
     */
    code: (code: string) => string,
    /**
     * The button that copies the value of a field.
     */
    copy: string,
    /**
     * The accessible name of that button, with the field, as every field has one.
     */
    copyOf: (field: string) => string,
    /**
     * What it says once a value is copied.
     */
    copied: (field: string) => string,
    /**
     * What it says when the browser refused to copy, like without a secure context.
     */
    copyFailed: string,
    /**
     * The heading of the values to compare once every field is entered.
     */
    checks: string,
    /**
     * What it says above them.
     */
    checksHint: string
};