/**
 * A document of a notice of the tax office, as the dialog of the notices lists it.
 */
export type AssessmentDocumentView = {
    /**
     * The id of the document, to download its file.
     */
    id: string,
    /**
     * The name it was uploaded with.
     */
    name: string,
    /**
     * Its name and the day of its notice, the text of its download button.
     */
    label: string
};