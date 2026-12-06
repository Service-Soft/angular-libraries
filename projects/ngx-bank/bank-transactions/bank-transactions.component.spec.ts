import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BankMatchModel, BankTransactionStatus, ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BANK_URLS, BOOKKEEPING_BASE_URL, IDS, PARTIAL_MATCH, PARTIAL_PAYMENT, RENT_MATCH, toJson, TRANSACTION_DETAILS } from '../fixtures/bank.fixtures';
import { BankTransactionsComponent } from './bank-transactions.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-transactions />',
    imports: [BankTransactionsComponent]
})
class HostComponent {}

const PARTIAL_REVERSAL: BankMatchModel = {
    ...PARTIAL_MATCH,
    id: 'd4000000-0000-4000-8000-000000000009',
    amount: '-500',
    reversesMatchId: IDS.partialMatch,
    confirmedAt: new Date('2026-11-25T09:00:00.000Z')
};

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => BankTestingUtilities.getText(row));
}

function findTransactionsRequest(requests: TestRequest[]): TestRequest | undefined {
    return BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/transactions`).at(-1);
}

function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? undefined;
}

// opens the transaction of a day from the table, and waits for its matches and its matching.
async function open(
    fixture: ComponentFixture<HostComponent>,
    root: HTMLElement,
    day: string,
    answers: Record<string, FakeAnswer> = BankBackendUtilities.getAnswers()
): Promise<HTMLElement> {
    FormTestingUtilities.click(root.querySelector('ui-table') ?? root, day);
    await BankTestingUtilities.settle(fixture, answers);
    const details: HTMLElement | null = root.querySelector('ngx-bank-transaction-details');
    if (details == undefined) {
        throw new Error('No transaction opened.');
    }
    return details;
}

// presses the button that reverses the first match, and waits for the dialog it opens.
async function openReversal(details: HTMLElement): Promise<HTMLDialogElement> {
    FormTestingUtilities.click(details.querySelector('section') ?? details, 'Reverse');
    return await vi.waitFor(() => {
        TestBed.tick();
        const dialog: HTMLDialogElement | undefined = findDialog();
        if (dialog == undefined) {
            throw new Error('No dialog opened.');
        }
        return dialog;
    });
}

describe('BankTransactionsComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        // the transactions of the current month show at first, which is the month of the fixtures here.
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-25T10:00:00') });
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBankConfig(BANK_URLS),
                provideApprovalRequestsConfig({ baseUrl: APPROVAL_REQUESTS_BASE_URL })
            ]
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('lists a page of the transactions of the current month with what of each is open, as the api answers it', async () => {
        const [, root, requests] = await render();

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&from=2026-11-01&until=2026-11-30');
        // no request per transaction
        expect(BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/matches`)).toHaveLength(0);
        expect(getRows(root)).toEqual([
            // each value after its column, which a phone shows as a card of the row
            // what is open with the sign of the transaction, like its amount
            'Booking date 11/30/2026 Counterparty Payment reference Account fee November Amount -€9.90 Open -€9.90 Status Open',
            'Booking date 11/20/2026 Counterparty Example Ltd. Payment reference Invoice 2026-0006 Amount €1,189.99 Open €0.00 Status Matched',
            'Booking date 11/11/2026 Counterparty Example Ltd. Payment reference Invoice 2026-0007 Amount €1,190.00 Open €1,190.00 Status Open',
            'Booking date 11/05/2026 Counterparty Sample Corp Payment reference Invoice 2026-0005 Amount €800.00 Open €300.00 '
            + 'Status Partly matched',
            'Booking date 11/03/2026 Counterparty Property management Miller Payment reference Rent November Amount -€850.00 Open -€850.00 '
            + 'Status Open',
            'Booking date 11/02/2026 Counterparty Jane Doe Payment reference Share capital deposit Amount €25,000.00 Open €25,000.00 '
            + 'Status Open'
        ]);
    });

    test('shows the current month for a period set to undefined, as a router binding its data to the inputs does', async () => {
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        fixture.componentRef.setInput('period', undefined);

        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&from=2026-11-01&until=2026-11-30');
        expect(getRows(fixture.nativeElement as HTMLElement)).not.toEqual(['Nothing found.']);
    });

    test('has the api filter the transactions by their status, and starts over on the first page', async () => {
        const [fixture, root] = await render();

        await BankTestingUtilities.select(fixture, root, 'Status', 'Matched');
        let requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.get('status')).toBe('MATCHED');
        expect(getRows(root).map(row => row.slice(0, 23))).toEqual(['Booking date 11/20/2026']);

        await BankTestingUtilities.select(fixture, root, 'Status', 'Open');
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.get('status')).toBe('OPEN');
        expect(getRows(root)).toHaveLength(5);
    });

    test('has the api filter the transactions by whether a match of them awaits an approval', async () => {
        const [fixture, root] = await render();

        await BankTestingUtilities.select(fixture, root, 'Approval', 'Awaiting approval');
        let requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.get('awaitingApproval')).toBe('true');

        await BankTestingUtilities.select(fixture, root, 'Approval', 'No pending approval');
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.get('awaitingApproval')).toBe('false');

        await BankTestingUtilities.select(fixture, root, 'Approval', 'All');
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.has('awaitingApproval')).toBe(false);
    });

    test('takes its filters from the query of a link, as a router binding its data to the inputs does', async () => {
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        // ?status=OPEN&approval=none&period=all, the transactions a person still has to match
        fixture.componentRef.setInput('status', 'OPEN');
        fixture.componentRef.setInput('approval', 'none');
        fixture.componentRef.setInput('period', 'all');
        let requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&status=OPEN&awaitingApproval=false');
        expect([...root.querySelectorAll('ui-input-select')].map(select => BankTestingUtilities.getText(select))).toEqual([
            expect.stringContaining('All accounts'),
            expect.stringContaining('Open'),
            expect.stringContaining('No pending approval')
        ]);

        // a value that is no option filters nothing
        fixture.componentRef.setInput('status', 'CLOSED');
        fixture.componentRef.setInput('approval', 'maybe');
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20');
    });

    test('shows the first page alone in compact, by the filters of its inputs, like on a dashboard', async () => {
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        fixture.componentRef.setInput('compact', true);
        fixture.componentRef.setInput('pageSize', 5);
        fixture.componentRef.setInput('status', 'OPEN');
        fixture.componentRef.setInput('approval', 'none');
        fixture.componentRef.setInput('period', 'all');
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/transactions`]: { status: 200, body: toJson({ items: TRANSACTION_DETAILS.slice(0, 5), totalAmount: 26 }) }
        };
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, answers);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=5&status=OPEN&awaitingApproval=false');
        expect(getRows(root)).toHaveLength(5);
        expect(root.querySelector('ui-input-select')).toBeNull();
        expect(root.querySelector('ui-pagination')).toBeNull();
        // nothing opens below the rows
        expect(root.querySelector('tbody button')).toBeNull();
    });

    test('takes the defaults of its filters and of compact from provideBankConfig, also for a filter set to undefined', async () => {
        TestBed.configureTestingModule({
            providers: [provideBankConfig({ ...BANK_URLS, transactionStatusFilter: BankTransactionStatus.OPEN, transactionApprovalFilter: 'none', compactTransactions: true })]
        });
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(findTransactionsRequest(requests)?.request.params.toString()).toContain('status=OPEN&awaitingApproval=false');
        expect(root.querySelector('ui-input-select')).toBeNull();

        // a router binding its query sets the inputs its link has no value of to undefined
        fixture.componentRef.setInput('compact', false);
        fixture.componentRef.setInput('status', undefined);
        fixture.componentRef.setInput('approval', undefined);
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect([...root.querySelectorAll('ui-input-select')].map(select => BankTestingUtilities.getText(select))).toEqual([
            expect.stringContaining('All accounts'),
            expect.stringContaining('Open'),
            expect.stringContaining('No pending approval')
        ]);
    });

    test('loads the next page from the api', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/transactions`]: { status: 200, body: toJson({ items: TRANSACTION_DETAILS, totalAmount: 26 }) }
        };
        await BankTestingUtilities.settle(fixture, answers);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        root.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')?.click();
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, answers);

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=2&limit=20&from=2026-11-01&until=2026-11-30');
    });

    test('loads the transactions of the account and the period chosen', async () => {
        const [fixture, root] = await render();

        await BankTestingUtilities.select(fixture, root, 'Account', 'Reserve account (DE02 1203 0000 0000 2020 51)');
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(findTransactionsRequest(requests)?.request.params.get('accountId')).toBe(IDS.reserve);
        expect(getRows(root)).toEqual(['Nothing found.']);
    });

    test('shows a transaction opened from the table with its matches, a reversal next to the match it reversed', async () => {
        const [fixture, root] = await render();

        const details: HTMLElement = await open(fixture, root, '11/03/2026');

        expect(root.querySelector('ui-heading.text-headline')?.textContent.trim()).toBe('Transaction of 11/03/2026');
        expect(BankTestingUtilities.getText(details.querySelector('ui-data-list'))).toBe(
            'Amount -€850.00 Open -€850.00 Booking date 11/03/2026 Value date 11/03/2026 Counterparty Property management Miller '
            + 'Payment reference Rent November Reference of the bank REF-0003'
        );
        // the expense named as the bookkeeping answers it
        expect([...details.querySelectorAll(':scope > section li')].map(match => BankTestingUtilities.getText(match))).toEqual([
            'Expense R-2026-11 Property management Miller -€850.00 Reversal Confirmed by 5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b on 11/10/2026',
            'Expense R-2026-11 Property management Miller €850.00 Reversed Confirmed by confidence-at-least-0.95 on 11/04/2026'
        ]);
        // neither a reversal nor a match reversed is reversed again
        expect(details.querySelector(':scope > section button[aria-label^="Reverse"]')).toBeNull();
        expect(details.querySelector('ngx-bank-matching')).not.toBeNull();
    });

    test('names the targets that answer, and shows one the api has no more by its id', async () => {
        const [fixture, root] = await render();
        const expenseMatch: BankMatchModel = { ...RENT_MATCH, id: 'd4000000-0000-4000-8000-000000000010', transactionId: IDS.partialPayment, amount: '100' };
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/matches?transactionId=${IDS.partialPayment}`]: BankBackendUtilities.getPage([expenseMatch, PARTIAL_MATCH]),
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${IDS.rentExpense}`]: { status: 404 }
        };

        const details: HTMLElement = await open(fixture, root, '11/05/2026', answers);

        expect([...details.querySelectorAll(':scope > section li')].map(match => BankTestingUtilities.getText(match).split(' €')[0])).toEqual([
            `Expense ${IDS.rentExpense}`,
            'Invoice 2026-0005 Sample Corp'
        ]);
        // a missing target is no failure of the view
        expect(details.querySelector('[role="alert"]')).toBeNull();
    });

    test('shows the payment difference a match accepts as paid of its invoice', async () => {
        const [fixture, root] = await render();

        const details: HTMLElement = await open(fixture, root, '11/20/2026');

        expect(BankTestingUtilities.getText(details.querySelector(':scope > section li'))).toBe(
            'Invoice 2026-0006 Example Ltd. €1,189.99 Reverse Payment difference €0.01 '
            + 'Confirmed by 5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b on 11/21/2026'
        );
    });

    test('reverses a match after the user confirmed it, and shows the transaction open again', async () => {
        const [fixture, root] = await render();
        const details: HTMLElement = await open(fixture, root, '11/05/2026');
        expect(BankTestingUtilities.getText(details.querySelector(':scope > section li')))
            .toBe('Invoice 2026-0005 Sample Corp €500.00 Reverse Confirmed by 5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b on 11/06/2026');

        const dialog: HTMLDialogElement = await openReversal(details);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Reverse this match?');
        FormTestingUtilities.click(dialog, 'Reverse');
        await BankTestingUtilities.render(fixture);
        const reversal: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BANK_BASE_URL}/matches/${IDS.partialMatch}/reversal` });
        reversal.flush(toJson(PARTIAL_REVERSAL));
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/matches?transactionId=${IDS.partialPayment}`]: BankBackendUtilities.getPage([PARTIAL_REVERSAL, PARTIAL_MATCH]),
            [`GET ${BANK_BASE_URL}/transactions`]: BankBackendUtilities.getPage(TRANSACTION_DETAILS.map(transaction => {
                return transaction.transaction.id === PARTIAL_PAYMENT.id ? { ...transaction, openAmount: '800' } : transaction;
            }))
        };
        await BankTestingUtilities.settle(fixture, answers);

        expect(details.querySelector(':scope > section p[role="status"]')?.textContent.trim())
            .toBe('The match with 2026-0005 Sample Corp was reversed.');
        expect(BankTestingUtilities.getText(details.querySelector('ui-data-list'))).toContain('Open €800.00');
        expect(getRows(root)[3]).toContain('Open €800.00 Status Open');
    });

    test('reverses nothing after cancelling, and shows the message of the api when it refuses', async () => {
        const [fixture, root] = await render();
        const details: HTMLElement = await open(fixture, root, '11/05/2026');

        FormTestingUtilities.click(await openReversal(details), 'Cancel');
        await fixture.whenStable();
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        FormTestingUtilities.click(await openReversal(details), 'Reverse');
        await BankTestingUtilities.render(fixture);
        const message: string = 'The match d4000000-0000-4000-8000-000000000001 is reversed already.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});

        expect(BankTestingUtilities.getText(details.querySelector(':scope > section [role="alert"]'))).toBe(`Error ${message}`);
    });
});