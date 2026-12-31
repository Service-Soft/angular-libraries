import { FiscalYearModel } from 'zibri-contract';

/**
 * What the dialog that changes a fiscal year opens with.
 */
export type FiscalYearEditDialogData = {
    /**
     * The open fiscal year to change.
     */
    fiscalYear: FiscalYearModel,
    /**
     * Whether another fiscal year follows it, so its end stays.
     */
    isFollowed: boolean
};