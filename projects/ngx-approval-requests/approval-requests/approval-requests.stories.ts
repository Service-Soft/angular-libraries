import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { Observable, of, throwError } from 'rxjs';
import { ApprovalActorKind, ApprovalRequestModel, ApprovalRequestStatus, PaginationResult } from 'zibri-contract';

import { ApprovalRequestsComponent } from './approval-requests.component';

const CLOSE: string = 'tasks.close';
const LABEL: string = 'tasks.label';
const SEND: string = 'invoices.send';

const ACTIONS: Record<string, string> = { [CLOSE]: 'Close a task', [LABEL]: 'Label a task', [SEND]: 'Send an invoice' };

function createRequest(id: number, action: string, summary: string, status: ApprovalRequestStatus): ApprovalRequestModel {
    const proposedAt: Date = new Date(Date.UTC(2026, 10, 24, 9, 30) - (id * 3_600_000));
    return {
        id: `request-${id}`,
        tenantId: 'tenant-1',
        action,
        input: {},
        summary,
        changes: [],
        preconditions: [],
        proposedBy: 'user-1',
        proposedByKind: ApprovalActorKind.USER,
        proposedAt,
        status,
        expiresAt: new Date(proposedAt.getTime() + (7 * 86_400_000))
    };
}

// every status and action, newest first.
const REQUESTS: ApprovalRequestModel[] = [
    createRequest(1, CLOSE, 'Close the task "Write the release notes"', ApprovalRequestStatus.PENDING),
    createRequest(2, LABEL, 'Label the task "Fix the login" as urgent', ApprovalRequestStatus.PENDING),
    createRequest(3, SEND, 'Send the invoice 2026-0142 to Example Ltd., whose total needs a second look', ApprovalRequestStatus.PENDING),
    createRequest(4, CLOSE, 'Close the task "Plan the sprint"', ApprovalRequestStatus.APPROVED),
    createRequest(5, LABEL, 'Label the task "Update the docs" as done', ApprovalRequestStatus.REJECTED),
    createRequest(6, SEND, 'Send the invoice 2026-0139 to Example Ltd.', ApprovalRequestStatus.FAILED),
    createRequest(7, CLOSE, 'Close the task "Old idea"', ApprovalRequestStatus.EXPIRED)
];

// more pending requests than fit on a page.
const MANY_REQUESTS: ApprovalRequestModel[] = Array.from({ length: 35 }, (_, index) => {
    return createRequest(index + 1, CLOSE, `Close the task "Task ${index + 1}"`, ApprovalRequestStatus.PENDING);
});

// answers a page of requests like the routes of the README: filtered, the latest proposed first.
function answerPage(requests: ApprovalRequestModel[], request: HttpRequest<unknown>): PaginationResult<ApprovalRequestModel> {
    const status: string | null = request.params.get('status');
    const action: string | null = request.params.get('action');
    const page: number = Number(request.params.get('page'));
    const limit: number = Number(request.params.get('limit'));
    const matching: ApprovalRequestModel[] = requests
        .filter(candidate => status == undefined || candidate.status === status)
        .filter(candidate => action == undefined || candidate.action === action);
    return { items: matching.slice((page - 1) * limit, page * limit), totalAmount: matching.length };
}

function provideBackend(answer: (request: HttpRequest<unknown>) => Observable<HttpEvent<unknown>>): ReturnType<typeof applicationConfig> {
    const backend: HttpInterceptorFn = request => answer(request);
    return applicationConfig({
        providers: [
            provideHttpClient(withInterceptors([backend])),
            provideRouter([]),
            provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests', reviewPath: '/approval-requests', actions: ACTIONS })
        ]
    });
}

function respondWith(requests: ApprovalRequestModel[]): (request: HttpRequest<unknown>) => Observable<HttpEvent<unknown>> {
    return request => of(new HttpResponse({ status: 200, body: answerPage(requests, request) }));
}

const meta: Meta<ApprovalRequestsComponent> = {
    title: 'Approval requests/Approval requests',
    component: ApprovalRequestsComponent,
    render: () => ({ template: '<ngx-approval-requests class="max-w-3xl" />' })
};
export default meta;

type Story = StoryObj<ApprovalRequestsComponent>;

export const Default: Story = {
    decorators: [provideBackend(respondWith(REQUESTS))]
};

export const ManyRequests: Story = {
    decorators: [provideBackend(respondWith(MANY_REQUESTS))]
};

export const NoRequests: Story = {
    decorators: [provideBackend(respondWith([]))]
};

export const LoadingFailed: Story = {
    decorators: [provideBackend(() => throwError(() => new HttpErrorResponse({ status: 503, url: '/api/approval-requests' })))]
};