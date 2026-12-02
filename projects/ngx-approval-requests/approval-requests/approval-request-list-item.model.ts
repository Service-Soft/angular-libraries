import { BadgeColor } from '@service-soft/ui/badge';

/**
 * An approval request as the list shows it.
 */
export type ApprovalRequestListItem = {
    /**
     * The id of the request.
     */
    id: string,
    /**
     * What the action does, which links to the review.
     */
    summary: string,
    /**
     * The commands of the link to the review.
     */
    link: string[],
    /**
     * What the action is called.
     */
    action: string,
    /**
     * What the status is called.
     */
    status: string,
    /**
     * The color of the badge of the status.
     */
    statusColor: BadgeColor,
    /**
     * When it was proposed, formatted.
     */
    proposedAt: string,
    /**
     * When it was proposed, as an ISO string for the datetime of its time element.
     */
    proposedAtIso: string
};