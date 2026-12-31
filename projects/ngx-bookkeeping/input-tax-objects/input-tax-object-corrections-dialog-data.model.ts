import { InputTaxObjectCorrectionModel } from 'zibri-contract';

/**
 * What the dialog of what is corrected of the input tax of something gets.
 */
export type InputTaxObjectCorrectionsDialogData = {
    /**
     * What it is, like "Milling machine".
     */
    name: string,
    /**
     * What is corrected, the earliest first.
     */
    corrections: InputTaxObjectCorrectionModel[],
    /**
     * The format of the currency of the books, which the amounts show in.
     */
    format: Intl.NumberFormat
};
