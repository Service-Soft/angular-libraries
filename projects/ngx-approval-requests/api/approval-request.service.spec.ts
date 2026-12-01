import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';
import { ApprovalActorKind, ApprovalDecisionType, ApprovalRequestDetailsModel, ApprovalRequestModel, ApprovalRequestStatus, PaginationResult } from 'zibri-contract';

import { ApprovalRequestService } from './approval-request.service';
import { provideApprovalRequestsConfig } from './approval-requests-config.provider';

const REQUEST: ApprovalRequestModel = {
    id: 'request-1',
    tenantId: 'tenant-1',
    action: 'tasks.close',
    input: { taskId: 'task-1' },
    reason: 'The release is out',
    summary: 'Close the task "Write the release notes"',
    changes: [{ entity: 'task', id: 'task-1', changes: [{ key: 'status', previousValue: 'open', newValue: 'done' }] }],
    preconditions: [{ entity: 'task', id: 'task-1', hash: 'q2X4n7mW1sYc0bJt9pVhR5kLdEaFzU3oGiN8wTe6yMQ' }],
    proposedBy: 'user-1',
    proposedByKind: ApprovalActorKind.USER,
    proposedAt: new Date('2026-11-24T09:30:00.000Z'),
    status: ApprovalRequestStatus.PENDING,
    expiresAt: new Date('2026-12-01T09:30:00.000Z')
};

const APPROVED: ApprovalRequestDetailsModel = {
    request: { ...REQUEST, status: ApprovalRequestStatus.APPROVED },
    decision: {
        id: 'decision-1',
        tenantId: 'tenant-1',
        chainSequence: 1,
        chainHash: 'hash',
        requestId: 'request-1',
        decision: ApprovalDecisionType.APPROVED,
        decidedBy: 'user-2',
        decidedByKind: ApprovalActorKind.USER,
        decidedAt: new Date('2026-11-24T10:00:00.000Z'),
        note: 'Looks right'
    }
};

// what the api sends: json, whose dates are strings.
function toJson(value: unknown): object {
    return JSON.parse(JSON.stringify(value)) as object;
}

function setup(): [ApprovalRequestService, HttpTestingController] {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests' })]
    });
    return [TestBed.inject(ApprovalRequestService), TestBed.inject(HttpTestingController)];
}

describe('ApprovalRequestService', () => {
    test('loads a page of requests with the filters as query, and answers their dates as Date', async () => {
        const [service, http] = setup();

        const page: Promise<PaginationResult<ApprovalRequestModel>> = service.resolveRequests({
            page: 2,
            limit: 10,
            status: ApprovalRequestStatus.PENDING,
            action: 'tasks.close'
        });
        const request: TestRequest = http.expectOne(({ method, url }) => method === 'GET' && url === '/api/approval-requests');
        expect(request.request.params.toString()).toBe('page=2&limit=10&status=PENDING&action=tasks.close');
        request.flush(toJson({ items: [REQUEST], totalAmount: 11 }));

        await expect(page).resolves.toEqual({ items: [REQUEST], totalAmount: 11 });
        http.verify();
    });

    test('loads the number of pending requests from the total of a page of them', async () => {
        const [service, http] = setup();

        const count: Promise<number> = service.resolvePendingCount();
        const request: TestRequest = http.expectOne(({ url }) => url === '/api/approval-requests');
        expect(request.request.params.toString()).toBe('page=1&limit=1&status=PENDING');
        request.flush(toJson({ items: [REQUEST], totalAmount: 3 }));

        await expect(count).resolves.toBe(3);
    });

    test('loads a request, decides it with a POST of the note below it, and keeps the last decision', async () => {
        const [service, http] = setup();

        const loaded: Promise<ApprovalRequestDetailsModel> = service.resolveRequest('request-1');
        // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
        http.expectOne({ method: 'GET', url: '/api/approval-requests/request-1' }).flush(toJson({ request: REQUEST, decision: null }));
        // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
        await expect(loaded).resolves.toEqual({ request: REQUEST, decision: null });
        expect(service.lastDecision()).toBeUndefined();

        const approved: Promise<ApprovalRequestDetailsModel> = service.approve('request-1', { note: 'Looks right' });
        const approve: TestRequest = http.expectOne({ method: 'POST', url: '/api/approval-requests/request-1/approve' });
        expect(approve.request.body).toEqual({ note: 'Looks right' });
        approve.flush(toJson(APPROVED));
        await expect(approved).resolves.toEqual(APPROVED);
        expect(service.lastDecision()).toEqual(APPROVED);

        void service.reject('request-1', {});
        http.expectOne({ method: 'POST', url: '/api/approval-requests/request-1/reject' });
        http.verify();
    });

    test('proposes an action with a POST of its name, input and reason, and answers its dates as Date', async () => {
        const [service, http] = setup();

        const proposed: Promise<ApprovalRequestDetailsModel> = service.propose({
            action: 'tasks.close',
            input: { taskId: 'task-1' },
            reason: 'The release is out'
        });
        const request: TestRequest = http.expectOne({ method: 'POST', url: '/api/approval-requests' });
        expect(request.request.body).toEqual({ action: 'tasks.close', input: { taskId: 'task-1' }, reason: 'The release is out' });
        // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
        request.flush(toJson({ request: REQUEST, decision: null }));

        // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
        await expect(proposed).resolves.toEqual({ request: REQUEST, decision: null });
        expect(service.lastDecision()).toBeUndefined();
    });

    test('says what is missing without the baseUrl', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });

        await expect(TestBed.inject(ApprovalRequestService).resolveRequest('request-1')).rejects.toThrow('provideApprovalRequestsConfig({ baseUrl })');
    });
});