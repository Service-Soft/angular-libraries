import { FiscalYearModel } from 'zibri-contract';

/**
 * What the template of the checks of an annual statement gets: the fiscal year that shows, as `let-fiscalYear`.
 */
export type AnnualStatementChecksContext = {
    /**
     * The fiscal year whose annual statement shows.
     */
    $implicit: FiscalYearModel
};