import { AnnualStatementObligationAction } from '@service-soft/ngx-bookkeeping/api';
import { BookkeepingObligationModel } from 'zibri-contract';

/**
 * An obligation of the fiscal year as it shows, with the action it is fulfilled by, if there is one.
 */
export type AnnualStatementObligationView = {
    /**
     * What identifies it among the obligations of the fiscal year.
     */
    key: string,
    /**
     * The obligation.
     */
    obligation: BookkeepingObligationModel,
    /**
     * The action of provideAnnualStatementObligationActions it is fulfilled by, if there is one.
     */
    action: AnnualStatementObligationAction | undefined,
    /**
     * Whether it has actions of its conformance on the api, or a document to download, which the app registered no action
     * for.
     */
    actionMissing: boolean
};