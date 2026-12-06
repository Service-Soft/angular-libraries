import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ApprovalActorKind, ApprovalDecisionModel, ApprovalDecisionType, ApprovalRequestDetailsModel, ApprovalRequestModel, ApprovalRequestStatus, ErrorResponseBody } from 'zibri-contract';

import { ApprovalRequestComponent } from './approval-request.component';

const REQUEST: ApprovalRequestModel = {
    id: 'request-1',
    tenantId: 'tenant-1',
    action: 'tasks.close',
    input: { taskId: 'task-1' },
    reason: 'The release is out',
    summary: 'Close the task "Write the release notes"',
    changes: [
        { entity: 'task', id: 'task-1', changes: [{ key: 'status', previousValue: 'open', newValue: 'done' }] },
        // eslint-disable-next-line unicorn/no-null -- the api sends null for a row the action creates
        { entity: 'comment', id: null, changes: [{ key: 'text', newValue: 'Closed with the release' }] }
    ],
    preconditions: [{ entity: 'task', id: 'task-1', hash: 'q2X4n7mW1sYc0bJt9pVhR5kLdEaFzU3oGiN8wTe6yMQ' }],
    proposedBy: 'task-cleanup',
    proposedByKind: ApprovalActorKind.SYSTEM,
    proposedAt: new Date('2026-11-24T09:30:00'),
    status: ApprovalRequestStatus.PENDING,
    expiresAt: new Date('2026-12-01T09:30:00')
};

// eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
const PENDING: ApprovalRequestDetailsModel = { request: REQUEST, decision: null };

const DECISION: ApprovalDecisionModel = {
    id: 'decision-1',
    tenantId: 'tenant-1',
    chainSequence: 1,
    chainHash: 'hash',
    requestId: 'request-1',
    decision: ApprovalDecisionType.APPROVED,
    decidedBy: 'user-2',
    decidedByKind: ApprovalActorKind.USER,
    decidedAt: new Date('2026-11-24T10:00:00'),
    note: 'Looks right'
};

const APPROVED: ApprovalRequestDetailsModel = { request: { ...REQUEST, status: ApprovalRequestStatus.APPROVED }, decision: DECISION };

@Component({
    selector: 'ngx-host',
    template: '<ngx-approval-request [requestId]="requestId()" />',
    imports: [ApprovalRequestComponent]
})
class HostComponent {
    readonly requestId: InputSignal<string> = input('request-1');
}

// what the api sends: json, whose dates are strings.
function toJson(value: unknown): object {
    return JSON.parse(JSON.stringify(value)) as object;
}

async function settle(fixture: ComponentFixture<HostComponent>): Promise<void> {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
}

async function render(details: ApprovalRequestDetailsModel = PENDING): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/api/approval-requests/request-1' })
        .flush(toJson(details));
    await settle(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? undefined;
}

// presses a button of the review, and answers the question it asks.
async function decide(fixture: ComponentFixture<HostComponent>, root: HTMLElement, button: string, answer: string): Promise<void> {
    FormTestingUtilities.click(root.querySelector('section:last-of-type') ?? root, button);
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = findDialog();
        if (opened == undefined) {
            throw new Error('No question was asked.');
        }
        return opened;
    });
    FormTestingUtilities.click(dialog, answer);
    await settle(fixture);
}

function typeNote(root: HTMLElement, note: string): void {
    const textarea: HTMLTextAreaElement | null = root.querySelector('textarea');
    if (textarea == undefined) {
        throw new Error('There is no note.');
    }
    textarea.value = note;
    textarea.dispatchEvent(new Event('input'));
}

// the texts of an element, one after the other, as a screen reader reads its elements.
function getText(element: Element | null): string {
    if (element == undefined) {
        return '';
    }
    const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    while (walker.nextNode()) {
        texts.push(walker.currentNode.textContent ?? '');
    }
    return texts.join(' ').replaceAll(/\s+/g, ' ')
        .trim();
}

describe('ApprovalRequestComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideApprovalRequestsConfig({ baseUrl: '/api/approval-requests' })]
        });
    });

    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('shows what the action does, who proposed it and why, and the values it changes on each row', async () => {
        const [, root] = await render();

        expect(getText(root.querySelector('h1'))).toBe('Close the task "Write the release notes"');
        expect(getText(root.querySelector('ui-badge'))).toBe('Pending');
        expect(getText(root.querySelector('dl'))).toBe([
            'Action tasks.close',
            'Proposed by task-cleanup (System)',
            'Proposed at 11/24/2026, 09:30 AM',
            'Expires at 12/01/2026, 09:30 AM',
            'Reason The release is out'
        ].join(' '));
        expect([...root.querySelectorAll('ngx-changes')].map(changes => [...changes.querySelectorAll('pre')].map(pre => pre.textContent)))
            .toEqual([['open', 'done'], ['-', 'Closed with the release']]);
        expect([...root.querySelectorAll('section p.text-label')].map(row => getText(row))).toEqual(['task task-1', 'comment new']);
    });

    test('approves the request with the note after confirming, and shows the outcome', async () => {
        const [fixture, root] = await render();
        typeNote(root, ' Looks right ');

        await decide(fixture, root, 'Approve', 'Approve');
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/approval-requests/request-1/approve' });
        expect(request.request.body).toEqual({ note: 'Looks right' });
        request.flush(toJson(APPROVED));
        await settle(fixture);

        expect(getText(root.querySelector('ui-badge'))).toBe('Approved');
        expect(getText(root.querySelector('ui-callout'))).toBe([
            'Success Approved The action ran.',
            'Decided by user-2 (User)',
            'Decided at 11/24/2026, 10:00 AM',
            'Note Looks right'
        ].join(' '));
        expect(root.querySelectorAll('section:last-of-type button')).toHaveLength(0);
        // the buttons that had the focus are gone, so the outcome takes it
        expect(document.activeElement).toBe(root.querySelector('[tabindex="-1"]'));
    });

    test('shows the message of the api when it refuses the approval, and keeps the request to decide', async () => {
        const [fixture, root] = await render();

        await decide(fixture, root, 'Approve', 'Approve');
        const body: ErrorResponseBody = {
            status: 409,
            name: 'ConflictError',
            message: 'The row task-1 of task changed since the approval request was proposed. Propose the action again.',
            paragraphs: ['The row task-1 of task changed since the approval request was proposed. Propose the action again.']
        };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/approval-requests/request-1/approve' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await settle(fixture);

        expect(getText(root.querySelector('section [role="alert"]'))).toBe(
            'Error The row task-1 of task changed since the approval request was proposed. Propose the action again.'
        );
        expect(getText(root.querySelector('ui-badge'))).toBe('Pending');
        expect([...root.querySelectorAll<HTMLButtonElement>('section:last-of-type button:not([popovertarget])')].map(button => button.disabled)).toEqual([false, false]);
    });

    test('says that the decision couldn\'t be sent when the api gives no message, like without a connection', async () => {
        const [fixture, root] = await render();

        await decide(fixture, root, 'Reject', 'Reject');
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: '/api/approval-requests/request-1/reject' })
            .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
        await settle(fixture);

        expect(getText(root.querySelector('section [role="alert"]'))).toBe('Error The decision couldn\'t be sent. Please try again.');
    });

    test('neither approves nor rejects without a confirmation', async () => {
        const [fixture, root] = await render();

        await decide(fixture, root, 'Approve', 'Cancel');
        expect(findDialog()).toBeUndefined();
        await decide(fixture, root, 'Reject', 'Cancel');

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(getText(root.querySelector('ui-badge'))).toBe('Pending');
    });

    test('shows the outcome of a decided request instead of asking for a decision', async () => {
        const [, root] = await render({
            request: { ...REQUEST, status: ApprovalRequestStatus.FAILED },
            decision: { ...DECISION, error: 'The task is locked by its project.' }
        });

        expect(root.querySelector('textarea')).toBeNull();
        expect(getText(root.querySelector('ui-callout'))).toBe([
            'Error Failed The action failed. Nothing it wrote was kept.',
            'Decided by user-2 (User)',
            'Decided at 11/24/2026, 10:00 AM',
            'Note Looks right',
            'Error The task is locked by its project.'
        ].join(' '));
    });

    test('says when the request couldn\'t be loaded', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        TestBed.tick();
        TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/api/approval-requests/request-1' })
            .flush('Not found', { status: 404, statusText: 'Not Found' });
        await settle(fixture);

        expect(getText((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]'))).toBe('The approval request couldn\'t be loaded.');
    });
});