import { BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

/**
 * What the dialog of an AnnualStatementObligationAction gets as DIALOG_DATA: the closed fiscal year, and its obligation
 * the user opened it for, whose `grantedActions` say what the user may do in it. Its type parameter names the actions
 * of the obligation, like `AnnualStatementObligationDialogData<EBilanzObligationAction>` of zibri-contract.
 */
export type AnnualStatementObligationDialogData<Action extends string = string> = {
    /**
     * The closed fiscal year that asks for the obligation.
     */
    fiscalYear: FiscalYearModel,
    /**
     * The obligation, as the api answered it when the dialog opened.
     */
    obligation: BookkeepingObligationModel<Action>
};