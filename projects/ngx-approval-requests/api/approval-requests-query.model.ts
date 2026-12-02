import { ApprovalRequestStatus } from 'zibri-contract';

/**
 * Which page of the approval requests to load, as `GET /` of the routes takes it.
 */
export type ApprovalRequestsQuery = {
    /**
     * The page, from 1 on.
     */
    page: number,
    /**
     * How many requests a page has, at most 100.
     */
    limit: number,
    /**
     * Only the requests of this status. Undefined for every status.
     */
    status?: ApprovalRequestStatus,
    /**
     * Only the requests of this action, by its name. Undefined for every action.
     */
    action?: string
};