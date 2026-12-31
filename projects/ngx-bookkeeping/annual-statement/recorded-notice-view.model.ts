/**
 * A notice of the tax office recorded before, as the dialog of the notices lists it.
 */
export type RecordedNoticeView = {
    /**
     * The day of the notice, at midnight UTC.
     */
    assessedOn: Date,
    /**
     * Its number among the notices of its day.
     */
    number: number,
    /**
     * The notice with its day, and with what it assesses where that tells the notices of a day apart.
     */
    label: string,
    /**
     * The name of the button deleting it, or undefined for a notice that posted an entry, which reversing the entry
     * takes back.
     */
    deleteLabel: string | undefined
};