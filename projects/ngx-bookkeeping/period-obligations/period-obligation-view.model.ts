import { BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

/**
 * An obligation of a part of a fiscal year as it shows.
 */
export type PeriodObligationView = {
    /**
     * What identifies it among those of every fiscal year.
     */
    key: string,
    /**
     * The fiscal year that asks for it.
     */
    fiscalYearId: string,
    /**
     * The same as the books hold it, whose values the user enters while it is open, undefined while it loads.
     */
    fiscalYear: FiscalYearModel | undefined,
    /**
     * The obligation.
     */
    obligation: BookkeepingObligationModel
};