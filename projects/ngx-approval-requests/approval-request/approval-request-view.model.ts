import { BadgeColor } from '@service-soft/ui/badge';
import { CalloutTone } from '@service-soft/ui/callout';
import { DataListItem } from '@service-soft/ui/data-list';

import { ApprovalRequestRowView } from './approval-request-row-view.model';

/**
 * An approval request and its decision, as the review shows them.
 */
export type ApprovalRequestView = {
    /**
     * What the action does, the heading of the review.
     */
    summary: string,
    /**
     * What the status is called.
     */
    status: string,
    /**
     * The color of the badge of the status.
     */
    statusColor: BadgeColor,
    /**
     * Whether it waits for a decision, which the review then asks for.
     */
    isPending: boolean,
    /**
     * What the status means, like that the action ran.
     */
    outcome: string,
    /**
     * The tone of the outcome once it is no longer pending.
     */
    outcomeTone: CalloutTone,
    /**
     * The action, who proposed it, when and why, and when it expires.
     */
    items: DataListItem[],
    /**
     * The rows the action writes, with the values it changes on each.
     */
    rows: ApprovalRequestRowView[],
    /**
     * Who decided it, when, with which note, and the error of its action. Empty while there is no decision.
     */
    decisionItems: DataListItem[]
};