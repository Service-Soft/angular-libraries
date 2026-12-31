/**
 * The texts of the dialog that records a notice of the tax office for an obligation, like the notice of the corporate
 * income tax of a tax return, which the annual statement opens for an obligation with `assessment`, to translate them.
 * The fields of the notice come from the api, in the language of the request.
 */
export type BookkeepingAssessmentLabels = {
    /**
     * The button of the obligation that opens the dialog.
     */
    assess: string,
    /**
     * The accessible name of that button, with what the obligation asks, as several show.
     */
    assessOf: (obligation: string) => string,
    /**
     * The heading of the dialog.
     */
    title: string,
    /**
     * What the dialog does with a notice.
     */
    hint: string,
    /**
     * The day of the notice.
     */
    assessedOn: string,
    /**
     * The button that records it.
     */
    record: string,
    /**
     * What it says once it is recorded.
     */
    recorded: string,
    /**
     * The heading of the notices recorded before.
     */
    recordedHeading: string,
    /**
     * In place of them, while none changed the books.
     */
    noneRecorded: string,
    /**
     * A notice recorded before, with its day.
     */
    recordedOn: (day: string) => string,
    /**
     * The button deleting a notice recorded before that posted nothing.
     */
    delete: string,
    /**
     * The name of that button, with the day of its notice.
     */
    deleteOf: (day: string) => string,
    /**
     * What the dialog says once a notice is deleted.
     */
    deleted: string,
    /**
     * How a notice recorded by mistake is taken back.
     */
    mistakeHint: string,
    /**
     * The heading of the documents of the notices, which shows while the api keeps them.
     */
    documentsHeading: string,
    /**
     * In place of them, while none was uploaded.
     */
    noDocuments: string,
    /**
     * The file input of a document.
     */
    documentFile: string,
    /**
     * What the file input takes, and which notice the document belongs to.
     */
    documentHint: string,
    /**
     * The button that uploads it.
     */
    upload: string,
    /**
     * What it says once it is uploaded.
     */
    uploaded: string,
    /**
     * The button that downloads a document, with its name and the day of its notice.
     */
    documentOf: (name: string, day: string) => string
};