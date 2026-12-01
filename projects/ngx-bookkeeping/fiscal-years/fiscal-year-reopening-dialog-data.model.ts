import { FiscalYearModel } from 'zibri-contract';

/**
 * The fiscal year the dialog reopens.
 */
export type FiscalYearReopeningDialogData = {
    /**
     * The fiscal year, which is closed.
     */
    fiscalYear: FiscalYearModel,
    /**
     * What it is called, like '2025'.
     */
    fiscalYearLabel: string
};
