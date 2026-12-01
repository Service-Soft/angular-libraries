import { Change } from 'zibri-contract';

/**
 * A value that changed, or would change: its key, and its value before and after. A Change of a change set is one, and
 * so is the ApprovalValueChangeModel of an approval request.
 */
export type ValueChange = Pick<Change, 'key' | 'previousValue' | 'newValue'>;