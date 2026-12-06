import { ApprovalActorKind, ApprovalRequestStatus } from 'zibri-contract';

/**
 * The texts the list and the review of approval requests show, to translate them.
 */
export type ApprovalRequestsLabels = {
    /**
     * What each status is called, like 'Pending'.
     */
    statuses: Record<ApprovalRequestStatus, string>,
    /**
     * What the review says about each status, like that the action ran once it is approved.
     */
    outcomes: Record<ApprovalRequestStatus, string>,
    /**
     * What each kind of actor is called, shown after its name, like 'System'.
     */
    actorKinds: Record<ApprovalActorKind, string>,
    /**
     * The filter of the status.
     */
    statusFilter: string,
    /**
     * The option of the status filter that shows the requests of every status.
     */
    allStatuses: string,
    /**
     * The filter of the action.
     */
    actionFilter: string,
    /**
     * The option of the action filter that shows the requests of every action.
     */
    allActions: string,
    /**
     * What the list says when no request matches the filters.
     */
    noRequests: string,
    /**
     * What the list says when the requests couldn't be loaded.
     */
    loadingRequestsFailed: string,
    /**
     * What screen readers call the pagination of the list.
     */
    pages: string,
    /**
     * The button that closes a review opened over the list.
     */
    close: string,
    /**
     * The name of the action of a request.
     */
    action: string,
    /**
     * Who or what proposed a request.
     */
    proposedBy: string,
    /**
     * When a request was proposed.
     */
    proposedAt: string,
    /**
     * When a request expires.
     */
    expiresAt: string,
    /**
     * Why a request was proposed.
     */
    reason: string,
    /**
     * The heading of the rows a request would write.
     */
    changes: string,
    /**
     * What a row the action creates is called, in place of its id.
     */
    newRow: string,
    /**
     * What the review says when the action changes no stored value.
     */
    noChanges: string,
    /**
     * The heading of the decision.
     */
    decision: string,
    /**
     * The input of the note sent with a decision.
     */
    note: string,
    /**
     * The hint below the input of the note.
     */
    noteHint: string,
    /**
     * The button that approves the request.
     */
    approve: string,
    /**
     * The button that rejects the request.
     */
    reject: string,
    /**
     * Who or what decided a request.
     */
    decidedBy: string,
    /**
     * When a request was decided.
     */
    decidedAt: string,
    /**
     * What the action failed with, once it ran and failed.
     */
    error: string,
    /**
     * What the review says when the request couldn't be loaded.
     */
    loadingRequestFailed: string,
    /**
     * What the review says when a decision was refused without a message of the server, like without a connection.
     */
    decisionFailed: string,
    /**
     * What screen readers read while the review loads.
     */
    loading: string
};