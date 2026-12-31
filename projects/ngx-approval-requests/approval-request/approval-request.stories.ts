import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { showDialogErrorHandler } from '@service-soft/ngx-error-handling/error-dialog';
import { provideErrorHandler } from '@service-soft/ngx-error-handling/error-handler';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { Observable, of, throwError } from 'rxjs';
import { ApprovalActorKind, ApprovalDecisionModel, ApprovalDecisionType, ApprovalRequestDetailsModel, ApprovalRequestModel, ApprovalRequestStatus, ErrorResponseBody } from 'zibri-contract';

import { ApprovalRequestComponent } from './approval-request.component';

const REQUEST_URL: string = '/api/approval-requests/request-1/approve';

// a row it changes with every kind of value, and one it creates.
const REQUEST: ApprovalRequestModel = {
    id: 'request-1',
    tenantId: 'tenant-1',
    action: 'tasks.close',
    input: { taskId: '0b6d6a7e-61a4-4c2f-9d0e-5f2b8c1e7a90' },
    reason: 'The release is out, so nothing is left to do on it.',
    summary: 'Close the task "Write the release notes"',
    changes: [
        {
            entity: 'task',
            id: '0b6d6a7e-61a4-4c2f-9d0e-5f2b8c1e7a90',
            changes: [
                { key: 'status', previousValue: 'open', newValue: 'done' },
                { key: 'closedAt', previousValue: undefined, newValue: '2026-11-24T10:00:00' },
                { key: 'labels', previousValue: ['release'], newValue: ['release', 'done'] }
            ]
        },
        // eslint-disable-next-line unicorn/no-null -- the api sends null for a row the action creates
        { entity: 'comment', id: null, changes: [{ key: 'text', newValue: 'Closed with the release.' }] }
    ],
    preconditions: [],
    proposedBy: 'task-cleanup',
    proposedByKind: ApprovalActorKind.SYSTEM,
    proposedAt: new Date('2026-11-24T09:30:00'),
    status: ApprovalRequestStatus.PENDING,
    expiresAt: new Date('2026-12-01T09:30:00')
};

const DECISION: ApprovalDecisionModel = {
    id: 'decision-1',
    tenantId: 'tenant-1',
    chainSequence: 1,
    chainHash: 'hash',
    requestId: 'request-1',
    decision: ApprovalDecisionType.APPROVED,
    decidedBy: 'jane@example.com',
    decidedByKind: ApprovalActorKind.USER,
    decidedAt: new Date('2026-11-24T10:00:00'),
    note: 'Looks right'
};

// eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
const PENDING: ApprovalRequestDetailsModel = { request: REQUEST, decision: null };

const APPROVED: ApprovalRequestDetailsModel = { request: { ...REQUEST, status: ApprovalRequestStatus.APPROVED }, decision: DECISION };

const CONFLICT_MESSAGE: string = 'The row 0b6d6a7e-61a4-4c2f-9d0e-5f2b8c1e7a90 of task changed since the approval request was proposed. '
    + 'Propose the action again.';

const CONFLICT: ErrorResponseBody = { status: 409, name: 'ConflictError', message: CONFLICT_MESSAGE, paragraphs: [CONFLICT_MESSAGE] };

/**
 * What the backend of a story answers deciding with.
 */
type DecisionAnswer = (request: HttpRequest<unknown>) => Observable<HttpEvent<unknown>>;

// answers the request with the details, and a decision like the routes of the README would.
function provideBackend(details: ApprovalRequestDetailsModel, decide: DecisionAnswer): ReturnType<typeof applicationConfig> {
    const backend: HttpInterceptorFn = request => request.method === 'GET'
        ? of(new HttpResponse({ status: 200, body: details }))
        : decide(request);
    return applicationConfig({
        providers: [
            provideHttpClient(withInterceptors([backend])),
            provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests' }),
            provideErrorHandler(showDialogErrorHandler())
        ]
    });
}

function answerDecided(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const rejected: ApprovalRequestDetailsModel = {
        request: { ...REQUEST, status: ApprovalRequestStatus.REJECTED },
        decision: { ...DECISION, decision: ApprovalDecisionType.REJECTED }
    };
    return of(new HttpResponse({ status: 200, body: request.url.endsWith('/reject') ? rejected : APPROVED }));
}

const meta: Meta<ApprovalRequestComponent> = {
    title: 'Approval requests/Approval request',
    component: ApprovalRequestComponent,
    render: () => ({ template: '<ngx-approval-request class="max-w-3xl" requestId="request-1" />' })
};
export default meta;

type Story = StoryObj<ApprovalRequestComponent>;

// approving or rejecting after confirming shows the outcome.
export const Pending: Story = {
    decorators: [provideBackend(PENDING, answerDecided)]
};

// approving shows the message of the api in the error dialog, like for a row that changed since, and the question stays
// open.
export const Refused: Story = {
    decorators: [provideBackend(PENDING, () => throwError(() => new HttpErrorResponse({ status: 409, error: CONFLICT, url: REQUEST_URL })))]
};

export const Approved: Story = {
    decorators: [provideBackend(APPROVED, answerDecided)]
};

export const Failed: Story = {
    decorators: [
        provideBackend({
            request: { ...REQUEST, status: ApprovalRequestStatus.FAILED },
            decision: { ...DECISION, error: 'The task is locked by its project.' }
        }, answerDecided)
    ]
};

export const Expired: Story = {
    // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
    decorators: [provideBackend({ request: { ...REQUEST, status: ApprovalRequestStatus.EXPIRED }, decision: null }, answerDecided)]
};