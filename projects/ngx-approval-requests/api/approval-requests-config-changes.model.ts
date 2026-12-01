import { ConfirmDialogData } from '@service-soft/ui/dialog';

import { ApprovalRequestsConfig } from './approval-requests-config.model';
import { ApprovalRequestsLabels } from './approval-requests-labels.model';

/**
 * The values to change in the config of the approval requests. Everything is optional, including every single path,
 * label and text of the confirm dialogs, but the requests need the baseUrl once.
 */
export type ApprovalRequestsConfigChanges = Partial<Omit<
    ApprovalRequestsConfig,
    'baseUrl' | 'paths' | 'statusColors' | 'labels' | 'approveConfirmDialogData' | 'rejectConfirmDialogData'
>> & {
    /**
     * The url of the approval request routes of your api, like 'https://api.example.com/approval-requests'.
     */
    baseUrl?: string,
    /**
     * The paths to change.
     */
    paths?: Partial<ApprovalRequestsConfig['paths']>,
    /**
     * The colors of the statuses to change.
     */
    statusColors?: Partial<ApprovalRequestsConfig['statusColors']>,
    /**
     * The labels to change.
     */
    labels?: Partial<Omit<ApprovalRequestsLabels, 'statuses' | 'outcomes' | 'actorKinds'>> & {
        /**
         * The names of the statuses to change.
         */
        statuses?: Partial<ApprovalRequestsLabels['statuses']>,
        /**
         * What the review says about the statuses to change.
         */
        outcomes?: Partial<ApprovalRequestsLabels['outcomes']>,
        /**
         * The names of the kinds of actors to change.
         */
        actorKinds?: Partial<ApprovalRequestsLabels['actorKinds']>
    },
    /**
     * The texts of the question before approving to change.
     */
    approveConfirmDialogData?: Partial<ConfirmDialogData>,
    /**
     * The texts of the question before rejecting to change.
     */
    rejectConfirmDialogData?: Partial<ConfirmDialogData>
};