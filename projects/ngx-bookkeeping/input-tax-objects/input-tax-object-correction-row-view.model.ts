/**
 * What is corrected of the input tax of something for a return, as its dialog shows it, formatted.
 */
export type InputTaxObjectCorrectionRowView = {
    /**
     * The calendar year it belongs to.
     */
    year: string,
    /**
     * The day whose return states it.
     */
    owedOn: string,
    /**
     * What is deducted later, below 0 for what is paid back.
     */
    tax: string,
    /**
     * Whether the books hold it already.
     */
    status: string
};
