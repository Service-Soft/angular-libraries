import { ApprovalValueChangeModel } from 'zibri-contract';

/**
 * A row an approval request would write, as the review shows it.
 */
export type ApprovalRequestRowView = {
    /**
     * The table of the row, like 'task'.
     */
    entity: string,
    /**
     * The id of the row, or the label of a new row.
     */
    id: string,
    /**
     * The values the action changes on it.
     */
    changes: ApprovalValueChangeModel[]
};