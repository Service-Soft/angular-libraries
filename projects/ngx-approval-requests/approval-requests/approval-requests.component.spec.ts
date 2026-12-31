import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { APPROVAL_REQUESTS_CONFIG, APPROVAL_REQUESTS_ROUTE, provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ApprovalActorKind, ApprovalRequestDetailsModel, ApprovalRequestModel, ApprovalRequestStatus, PaginationResult } from 'zibri-contract';

import { ApprovalRequestsComponent } from './approval-requests.component';

function createRequest(id: string, action: string, summary: string, status: ApprovalRequestStatus): ApprovalRequestModel {
    return {
        id,
        tenantId: 'tenant-1',
        action,
        input: {},
        summary,
        changes: [],
        preconditions: [],
        proposedBy: 'task-cleanup',
        proposedByKind: ApprovalActorKind.SYSTEM,
        proposedAt: new Date('2026-11-24T09:30:00'),
        status,
        expiresAt: new Date('2026-12-01T09:30:00')
    };
}

const ARCHIVE_REQUEST: ApprovalRequestModel = createRequest('request-1', 'tasks.archive', 'Archive the project "Website"', ApprovalRequestStatus.PENDING);

const REQUESTS: ApprovalRequestModel[] = [
    createRequest('request-2', 'tasks.close', 'Close the task "Write the release notes"', ApprovalRequestStatus.PENDING),
    ARCHIVE_REQUEST
];

// eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
const ARCHIVE_DETAILS: ApprovalRequestDetailsModel = { request: ARCHIVE_REQUEST, decision: null };

@Component({
    selector: 'ngx-host',
    template: '<ngx-approval-requests />',
    imports: [ApprovalRequestsComponent]
})
class HostComponent {}

// what the api sends: json, whose dates are strings.
function toJson(value: unknown): object {
    return JSON.parse(JSON.stringify(value)) as object;
}

// answers the request for a page of requests, and renders it.
async function flushRequests(
    fixture: ComponentFixture<unknown>,
    page: PaginationResult<ApprovalRequestModel> = { items: REQUESTS, totalAmount: REQUESTS.length }
): Promise<TestRequest> {
    // a request that is still open keeps the fixture from becoming stable, so it is answered first.
    TestBed.tick();
    const request: TestRequest = TestBed.inject(HttpTestingController)
        .expectOne(({ method, url }) => method === 'GET' && url === '/api/approval-requests');
    request.flush(toJson(page));
    await fixture.whenStable();
    return request;
}

async function render(page?: PaginationResult<ApprovalRequestModel>): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest]> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([]),
            provideApprovalRequestsConfig({
                baseUrl: '/api/approval-requests',
                actions: { 'tasks.close': 'Close a task', 'tasks.label': 'Label a task' }
            })
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const request: TestRequest = await flushRequests(fixture, page);
    return [fixture, fixture.nativeElement as HTMLElement, request];
}

function getQuery(request: TestRequest): string {
    return request.request.params.toString();
}

// opens a select by its label and picks an option, like a user does.
async function choose(fixture: ComponentFixture<HostComponent>, root: HTMLElement, label: string, option: string): Promise<void> {
    const labelElement: HTMLLabelElement | undefined = [...root.querySelectorAll('label')].find(candidate => candidate.textContent.trim() === label);
    const combobox: HTMLElement | null = root.querySelector(`[role="combobox"][aria-labelledby="${labelElement?.id ?? ''}"]`);
    combobox?.click();
    await fixture.whenStable();
    [...root.querySelectorAll<HTMLElement>('[role="option"]')].find(candidate => candidate.textContent.trim() === option)
        ?.click();
}

describe('ApprovalRequestsComponent', () => {
    test('loads the pending requests, and shows each with its status, action and date, linking to its review', async () => {
        const [, root, request] = await render();

        expect(getQuery(request)).toBe('page=1&limit=10&status=PENDING');
        const items: HTMLLIElement[] = [...root.querySelectorAll('li')];
        // the parts of each request, which are separated by a gap instead of spaces.
        expect(items.map(item => [...item.querySelectorAll('ui-badge, span, time, a')].map(part => part.textContent.trim()).join(' '))).toEqual([
            'Pending Close a task 11/24/2026, 09:30 AM Close the task "Write the release notes"',
            // an action the config doesn't name shows by its name
            'Pending tasks.archive 11/24/2026, 09:30 AM Archive the project "Website"'
        ]);
        // below the route of the list, which opens it in a dialog over it
        expect(items[0]?.querySelector('a')?.getAttribute('href')).toBe('/requests/request-2');
        expect(items[0]?.querySelector('time')?.getAttribute('datetime')).toBe(new Date('2026-11-24T09:30:00').toISOString());
    });

    test('filters by status and action, and starts over at the first page when a filter changes', async () => {
        const [fixture, root] = await render({ items: REQUESTS, totalAmount: 25 });

        FormTestingUtilities.click(root, '3');
        expect(getQuery(await flushRequests(fixture))).toBe('page=3&limit=10&status=PENDING');

        await choose(fixture, root, 'Status', 'All statuses');
        expect(getQuery(await flushRequests(fixture))).toBe('page=1&limit=10');

        await choose(fixture, root, 'Status', 'Rejected');
        expect(getQuery(await flushRequests(fixture))).toBe('page=1&limit=10&status=REJECTED');

        await choose(fixture, root, 'Action', 'Label a task');
        expect(getQuery(await flushRequests(fixture, { items: [], totalAmount: 0 }))).toBe('page=1&limit=10&status=REJECTED&action=tasks.label');
        expect(FormTestingUtilities.getText(root, 'li')).toBe('No approval request matches the filters.');
        expect(root.querySelector('nav')).toBeNull();
    });

    test('says when the requests couldn\'t be loaded', async () => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests' })]
        });
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        TestBed.tick();
        TestBed.inject(HttpTestingController).expectOne(({ url }) => url === '/api/approval-requests')
            .flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(FormTestingUtilities.getText(root, '[role="alert"]')).toBe('The approval requests couldn\'t be loaded.');
        // without actions in the config, there is no filter of the action
        expect([...root.querySelectorAll('label')].map(label => label.textContent.trim())).toEqual(['Status']);
    });

    test('refuses a reviewPath of more than one segment, which APPROVAL_REQUESTS_ROUTE can\'t match', () => {
        TestBed.configureTestingModule({
            providers: [provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests', reviewPath: 'approvals/requests' })]
        });

        expect(() => TestBed.inject(APPROVAL_REQUESTS_CONFIG)).toThrow('is a single segment without a slash');
    });

    describe('with a review open over the list', () => {
        let removeModalDialogs: () => void;

        beforeEach(() => {
            removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        });

        afterEach(() => {
            removeModalDialogs();
            for (const dialog of document.querySelectorAll('dialog')) {
                dialog.remove();
            }
        });

        test('loads the list and its review from the config of its route, where the app has none', async () => {
            TestBed.configureTestingModule({
                providers: [
                    provideHttpClient(),
                    provideHttpClientTesting(),
                    provideRouter([
                        {
                            path: 'section',
                            providers: [provideApprovalRequestsConfig({ baseUrl: '/api/section/approval-requests' })],
                            children: [{ ...APPROVAL_REQUESTS_ROUTE, component: PageComponent }]
                        }
                    ], withComponentInputBinding())
                ]
            });
            const harness: RouterTestingHarness = await RouterTestingHarness.create();
            document.body.append(harness.fixture.nativeElement as HTMLElement);
            await harness.navigateByUrl('/section/requests/request-1');
            TestBed.tick();
            const controller: HttpTestingController = TestBed.inject(HttpTestingController);
            controller.expectOne(({ url }) => url === '/api/section/approval-requests').flush(toJson({ items: REQUESTS, totalAmount: REQUESTS.length }));
            TestBed.tick();
            await new Promise(resolve => setTimeout(resolve));
            controller.expectOne({ method: 'GET', url: '/api/section/approval-requests/request-1' }).flush(toJson(ARCHIVE_DETAILS));
            await harness.fixture.whenStable();

            expect(document.querySelector('dialog[open]')?.getAttribute('aria-label')).toBe('Archive the project "Website"');
            controller.verify();
        });

        test('opens the review of requests/:requestId in a dialog over the list, and goes back to the list once it closes', async () => {
            const harness: RouterTestingHarness = await renderReview('/dashboard/requests/request-1');
            const page: unknown = harness.routeDebugElement?.componentInstance;
            await flushReview(harness.fixture, 'request-1', ARCHIVE_DETAILS);

            const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
            expect(dialog?.getAttribute('aria-label')).toBe('Archive the project "Website"');
            expect(FormTestingUtilities.getText(dialog ?? document.body, 'h1')).toBe('Archive the project "Website"');

            await closeReview(harness.fixture);

            expect(TestBed.inject(Router).url).toBe('/dashboard');
            expect(document.querySelector('dialog[open]')).toBeNull();
            expect(harness.routeDebugElement?.componentInstance).toBe(page);
        });

        test('keeps the query params and the fragment of the url when the review closes', async () => {
            const harness: RouterTestingHarness = await renderReview('/dashboard/requests/request-1?tab=approvals#latest');
            await flushReview(harness.fixture, 'request-1', ARCHIVE_DETAILS);

            await closeReview(harness.fixture);

            expect(TestBed.inject(Router).url).toBe('/dashboard?tab=approvals#latest');
        });

        test('can be closed when the request couldn\'t be loaded', async () => {
            const harness: RouterTestingHarness = await renderReview('/dashboard/requests/deleted');
            await flushReview(harness.fixture, 'deleted', undefined);

            const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
            expect(FormTestingUtilities.getText(dialog ?? document.body, '[role="alert"]')).toBe('The approval request couldn\'t be loaded.');

            await closeReview(harness.fixture);

            expect(TestBed.inject(Router).url).toBe('/dashboard');
            expect(document.querySelector('dialog[open]')).toBeNull();
        });

        test('sets requestId to undefined when a review opened without its route closes, and stays where it is', async () => {
            TestBed.configureTestingModule({
                providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests' })]
            });
            await TestBed.inject(Router).navigateByUrl('/?tab=approvals');
            const fixture: ComponentFixture<BoundHostComponent> = TestBed.createComponent(BoundHostComponent);
            document.body.append(fixture.nativeElement as HTMLElement);
            TestBed.tick();
            TestBed.inject(HttpTestingController).expectOne(({ url }) => url === '/api/approval-requests')
                .flush(toJson({ items: REQUESTS, totalAmount: REQUESTS.length }));
            await flushReview(fixture, 'request-1', ARCHIVE_DETAILS);

            await closeReview(fixture);

            expect(fixture.componentInstance.requestId()).toBeUndefined();
            expect(TestBed.inject(Router).url).toBe('/?tab=approvals');
            expect(document.querySelector('dialog[open]')).toBeNull();
            (fixture.nativeElement as HTMLElement).remove();
        });
    });
});

@Component({
    selector: 'ngx-bound-host',
    template: '<ngx-approval-requests [(requestId)]="requestId" />',
    imports: [ApprovalRequestsComponent]
})
class BoundHostComponent {
    readonly requestId: WritableSignal<string | undefined> = signal('request-1');
}

// renders the list in the route of APPROVAL_REQUESTS_ROUTE below /dashboard at the url, and answers the request of its
// page.
async function renderReview(url: string): Promise<RouterTestingHarness> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([{ path: 'dashboard', children: [{ ...APPROVAL_REQUESTS_ROUTE, component: PageComponent }] }], withComponentInputBinding()),
            provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests' })
        ]
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create();
    document.body.append(harness.fixture.nativeElement as HTMLElement);
    await harness.navigateByUrl(url);
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne(({ url: requestUrl }) => requestUrl === '/api/approval-requests')
        .flush(toJson({ items: REQUESTS, totalAmount: REQUESTS.length }));
    return harness;
}

// answers the request of the review with the details, or with not found without them.
async function flushReview(fixture: ComponentFixture<unknown>, requestId: string, details: ApprovalRequestDetailsModel | undefined): Promise<void> {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: `/api/approval-requests/${requestId}` });
    if (details == undefined) {
        request.flush('Not found', { status: 404, statusText: 'Not Found' });
    }
    else {
        request.flush(toJson(details));
    }
    await fixture.whenStable();
}

async function closeReview(fixture: ComponentFixture<unknown>): Promise<void> {
    const dialog: HTMLDialogElement | null = document.querySelector('dialog[open]');
    dialog?.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    await fixture.whenStable();
}

@Component({
    selector: 'ngx-page',
    template: '<ngx-approval-requests [requestId]="requestId()" />',
    imports: [ApprovalRequestsComponent]
})
class PageComponent {
    readonly requestId: InputSignal<string | undefined> = input<string>();
}