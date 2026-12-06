import { BadgeColor } from '@service-soft/ui/badge';
import { ConfirmDialogData } from '@service-soft/ui/dialog';
import { HeadingLevel } from '@service-soft/ui/heading';
import { ApprovalRequestStatus } from 'zibri-contract';

import { ApprovalRequestsLabels } from './approval-requests-labels.model';
import { ApprovalRequestsPaths } from './approval-requests-paths.model';

/**
 * Where the approval requests are, and the values their list and review use.
 */
export type ApprovalRequestsConfig = {
    /**
     * The url of the approval request routes of your api, like 'https://api.example.com/approval-requests'. Undefined
     * until provideApprovalRequestsConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The paths below a request that decide it.
     */
    paths: ApprovalRequestsPaths,
    /**
     * How many requests a page of the list has. At most 100, which a page of the api holds.
     */
    pageSize: number,
    /**
     * How the dates of a request are shown: a fixed format, in the format of Angular's DatePipe, or undefined for the day
     * and the time in the language of the app's LOCALE_ID.
     */
    dateFormat: string | undefined,
    /**
     * The actions of the app by their name, with what they are called, like `{ 'tasks.close': 'Close a task' }`. The list
     * offers them as a filter, and both show what they are called instead of their name.
     */
    actions: Record<string, string>,
    /**
     * The path below the route of the list a request links to with its id after it, which opens its review in a dialog
     * over the list: `<list>/<reviewPath>/<requestId>`, which `APPROVAL_REQUESTS_ROUTE` matches. A single segment without
     * a slash, which development builds check. 'requests' by default.
     */
    reviewPath: string,
    /**
     * The level of the heading of the review, the summary of the request. Its sections are headed one level below.
     */
    headingLevel: HeadingLevel,
    /**
     * The color of the badge of each status, which also says the status in text.
     */
    statusColors: Record<ApprovalRequestStatus, BadgeColor>,
    /**
     * The texts of the list and the review.
     */
    labels: ApprovalRequestsLabels,
    /**
     * The question before approving a request.
     */
    approveConfirmDialogData: ConfirmDialogData,
    /**
     * The question before rejecting a request.
     */
    rejectConfirmDialogData: ConfirmDialogData
};