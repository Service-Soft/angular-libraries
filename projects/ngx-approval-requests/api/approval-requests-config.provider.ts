import { inject, InjectionToken, Provider } from '@angular/core';
import { ApprovalActorKind, ApprovalRequestStatus } from 'zibri-contract';

import { ApprovalRequestService } from './approval-request.service';
import { ApprovalRequestsConfigChanges } from './approval-requests-config-changes.model';
import { ApprovalRequestsConfig } from './approval-requests-config.model';

declare const ngDevMode: unknown;

/**
 * The values of the approval requests when nothing changes them. Their texts are $localize, which an app translates like
 * its own, and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultApprovalRequestsConfig(): ApprovalRequestsConfig {
    return {
        baseUrl: undefined,
        paths: { approve: 'approve', reject: 'reject' },
        pageSize: 10,
        dateFormat: undefined,
        actions: {},
        reviewPath: 'requests',
        headingLevel: 1,
        // the badge says the status in text as well, so the color is never the only cue.
        statusColors: {
            [ApprovalRequestStatus.PENDING]: 'primary',
            [ApprovalRequestStatus.APPROVED]: 'success',
            [ApprovalRequestStatus.REJECTED]: 'neutral',
            [ApprovalRequestStatus.EXPIRED]: 'neutral',
            [ApprovalRequestStatus.FAILED]: 'error'
        },
        labels: {
            statuses: {
                [ApprovalRequestStatus.PENDING]: $localize`:@@ngx-approval-requests.api.statuses.pending:Pending`,
                [ApprovalRequestStatus.APPROVED]: $localize`:@@ngx-approval-requests.api.statuses.approved:Approved`,
                [ApprovalRequestStatus.REJECTED]: $localize`:@@ngx-approval-requests.api.statuses.rejected:Rejected`,
                [ApprovalRequestStatus.EXPIRED]: $localize`:@@ngx-approval-requests.api.statuses.expired:Expired`,
                [ApprovalRequestStatus.FAILED]: $localize`:@@ngx-approval-requests.api.statuses.failed:Failed`
            },
            outcomes: {
                [ApprovalRequestStatus.PENDING]: $localize`:@@ngx-approval-requests.api.outcomes.pending:Nothing runs until someone approves it.`,
                [ApprovalRequestStatus.APPROVED]: $localize`:@@ngx-approval-requests.api.outcomes.approved:The action ran.`,
                [ApprovalRequestStatus.REJECTED]: $localize`:@@ngx-approval-requests.api.outcomes.rejected:The action did not run.`,
                [ApprovalRequestStatus.EXPIRED]: $localize`:@@ngx-approval-requests.api.outcomes.expired:Nobody decided it in time. The action did not run.`,
                [ApprovalRequestStatus.FAILED]: $localize`:@@ngx-approval-requests.api.outcomes.failed:The action failed. Nothing it wrote was kept.`
            },
            actorKinds: {
                [ApprovalActorKind.USER]: $localize`:@@ngx-approval-requests.api.actorKinds.user:User`,
                [ApprovalActorKind.SYSTEM]: $localize`:@@ngx-approval-requests.api.actorKinds.system:System`,
                [ApprovalActorKind.POLICY]: $localize`:@@ngx-approval-requests.api.actorKinds.policy:Policy`
            },
            statusFilter: $localize`:@@ngx-approval-requests.api.statusFilter:Status`,
            allStatuses: $localize`:@@ngx-approval-requests.api.allStatuses:All statuses`,
            actionFilter: $localize`:@@ngx-approval-requests.api.actionFilter:Action`,
            allActions: $localize`:@@ngx-approval-requests.api.allActions:All actions`,
            noRequests: $localize`:@@ngx-approval-requests.api.noRequests:No approval request matches the filters.`,
            loadingRequestsFailed: $localize`:@@ngx-approval-requests.api.loadingRequestsFailed:The approval requests couldn't be loaded.`,
            pages: $localize`:@@ngx-approval-requests.api.pages:Pages of the approval requests`,
            close: $localize`:@@ngx-approval-requests.api.close:Close`,
            action: $localize`:@@ngx-approval-requests.api.action:Action`,
            proposedBy: $localize`:@@ngx-approval-requests.api.proposedBy:Proposed by`,
            proposedAt: $localize`:@@ngx-approval-requests.api.proposedAt:Proposed at`,
            expiresAt: $localize`:@@ngx-approval-requests.api.expiresAt:Expires at`,
            reason: $localize`:@@ngx-approval-requests.api.reason:Reason`,
            changes: $localize`:@@ngx-approval-requests.api.changes:Changes`,
            newRow: $localize`:@@ngx-approval-requests.api.newRow:new`,
            noChanges: $localize`:@@ngx-approval-requests.api.noChanges:The action changes no stored values.`,
            decision: $localize`:@@ngx-approval-requests.api.decision:Decision`,
            note: $localize`:@@ngx-approval-requests.api.note:Note`,
            noteHint: $localize`:@@ngx-approval-requests.api.noteHint:Sent with your decision, like why you reject it`,
            approve: $localize`:@@ngx-approval-requests.api.approve:Approve`,
            reject: $localize`:@@ngx-approval-requests.api.reject:Reject`,
            decidedBy: $localize`:@@ngx-approval-requests.api.decidedBy:Decided by`,
            decidedAt: $localize`:@@ngx-approval-requests.api.decidedAt:Decided at`,
            error: $localize`:@@ngx-approval-requests.api.error:Error`,
            loadingRequestFailed: $localize`:@@ngx-approval-requests.api.loadingRequestFailed:The approval request couldn't be loaded.`,
            loading: $localize`:@@ngx-approval-requests.api.loading:Loading the approval request`
        },
        approveConfirmDialogData: {
            title: $localize`:@@ngx-approval-requests.api.approveConfirmDialogData.title:Approve this request?`,
            paragraphs: [$localize`:@@ngx-approval-requests.api.approveConfirmDialogData.paragraphs:The action runs right away, in your name.`],
            confirmButtonLabel: $localize`:@@ngx-approval-requests.api.approveConfirmDialogData.confirmButtonLabel:Approve`,
            cancelButtonLabel: $localize`:@@ngx-approval-requests.api.approveConfirmDialogData.cancelButtonLabel:Cancel`,
            confirmButtonColor: 'primary'
        },
        rejectConfirmDialogData: {
            title: $localize`:@@ngx-approval-requests.api.rejectConfirmDialogData.title:Reject this request?`,
            paragraphs: [$localize`:@@ngx-approval-requests.api.rejectConfirmDialogData.paragraphs:The action won't run. This can't be undone.`],
            confirmButtonLabel: $localize`:@@ngx-approval-requests.api.rejectConfirmDialogData.confirmButtonLabel:Reject`,
            cancelButtonLabel: $localize`:@@ngx-approval-requests.api.rejectConfirmDialogData.cancelButtonLabel:Cancel`,
            confirmButtonColor: 'error'
        }
    };
}

/**
 * Checks that the reviewPath is a single segment of a url.
 * @param reviewPath - The reviewPath of provideApprovalRequestsConfig.
 * @throws When it is empty or has a slash.
 */
function validateReviewPath(reviewPath: string): void {
    // APPROVAL_REQUESTS_ROUTE matches the review as exactly two segments, and closing it goes back by two, so a
    // reviewPath with a slash would open no review and close to the wrong url.
    if (!/^[^/]+$/.test(reviewPath)) {
        throw new Error(
            `The reviewPath of provideApprovalRequestsConfig is a single segment without a slash, like 'requests', not '${reviewPath}'.`
        );
    }
}

/**
 * Where the approval requests are, and the values their list and review use, below this injector. Change them with
 * provideApprovalRequestsConfig.
 */
export const APPROVAL_REQUESTS_CONFIG: InjectionToken<ApprovalRequestsConfig> = new InjectionToken<ApprovalRequestsConfig>(
    'APPROVAL_REQUESTS_CONFIG',
    { providedIn: 'root', factory: () => getDefaultApprovalRequestsConfig() }
);

/**
 * Sets where the approval requests are, `{ baseUrl }`, and changes the values their list and review use, like the
 * labels to translate them. Provide it in the application config for the whole app, or in a component or route for only
 * that part of it. Values you leave out are taken from the parent injector, including single paths, labels and texts of
 * the dialogs. It provides the ApprovalRequestService there as well, which reads it: an app that extends the service
 * provides its own after it, `{ provide: ApprovalRequestService, useClass: AppApprovalRequestService }`.
 * @param config - The values to change.
 * @returns The providers of APPROVAL_REQUESTS_CONFIG and of the ApprovalRequestService.
 */
export function provideApprovalRequestsConfig(config: ApprovalRequestsConfigChanges): Provider[] {
    return [
        {
            provide: APPROVAL_REQUESTS_CONFIG,
            useFactory: (): ApprovalRequestsConfig => {
                if ((typeof ngDevMode === 'undefined' || ngDevMode) && config.reviewPath != undefined) {
                    validateReviewPath(config.reviewPath);
                }
                const parent: ApprovalRequestsConfig = inject(APPROVAL_REQUESTS_CONFIG, { skipSelf: true, optional: true })
                    ?? getDefaultApprovalRequestsConfig();
                return {
                    ...parent,
                    ...config,
                    baseUrl: config.baseUrl ?? parent.baseUrl,
                    paths: { ...parent.paths, ...config.paths },
                    statusColors: { ...parent.statusColors, ...config.statusColors },
                    labels: {
                        ...parent.labels,
                        ...config.labels,
                        statuses: { ...parent.labels.statuses, ...config.labels?.statuses },
                        outcomes: { ...parent.labels.outcomes, ...config.labels?.outcomes },
                        actorKinds: { ...parent.labels.actorKinds, ...config.labels?.actorKinds }
                    },
                    approveConfirmDialogData: { ...parent.approveConfirmDialogData, ...config.approveConfirmDialogData },
                    rejectConfirmDialogData: { ...parent.rejectConfirmDialogData, ...config.rejectConfirmDialogData }
                };
            }
        },
        // the ApprovalRequestService of the root would only know the config of the root.
        ApprovalRequestService
    ];
}