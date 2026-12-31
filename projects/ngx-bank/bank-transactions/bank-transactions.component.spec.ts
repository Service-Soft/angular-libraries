import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { BankFileUtilities, provideBankConfig } from '@service-soft/ngx-bank/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, MockInstance, test, vi } from 'vitest';
import { BankMatchModel, BankTransactionMatchStatus, ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { ACCOUNTS_ONE_IN_USE, APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BANK_URLS, BOOKKEEPING_BASE_URL, CARD_MATCH, CARD_PAYMENT, IDS, INVOICING_BASE_URL, PARTIAL_MATCH, PARTIAL_PAYMENT, RENT_MATCH, toJson, TRANSACTION_DETAILS } from '../fixtures/bank.fixtures';
import { BankTransactionsComponent } from './bank-transactions.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-transactions />',
    imports: [BankTransactionsComponent]
})
class HostComponent {}

@Component({
    selector: 'ngx-importing-host',
    template: '<ngx-bank-transactions canImport />',
    imports: [BankTransactionsComponent]
})
class ImportingHostComponent {}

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

// the badges of the filters set, in the footer of the table
function getFilters(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table-footer li')].map(badge => BankTestingUtilities.getText(badge));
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
    // in the dialog it opens, outside of the view
    const details: HTMLElement | null = document.querySelector('dialog[open] ngx-bank-transaction-details');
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
    // the errors the ErrorHandler of the app got.
    let errors: unknown[];

    beforeEach(() => {
        // the transactions of the current month show at first, which is the month of the fixtures here.
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-25T10:00:00') });
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        errors = [];
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBankConfig(BANK_URLS),
                provideApprovalRequestsConfig({ baseUrl: APPROVAL_REQUESTS_BASE_URL }),
                ErrorHandlerTestingUtilities.provideErrorList(errors)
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

    test('lists a page of the transactions of the current month with how far the matching of each is, as the api answers it', async () => {
        const [, root, requests] = await render();

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&from=2026-11-01&until=2026-11-30');
        // no request per transaction
        expect(BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/matches`)).toHaveLength(0);
        expect(getRows(root)).toEqual([
            // each value after its column, which a phone shows as a card of the row
            'Booking date 11/30/2026 Account Business account Counterparty Payment reference Account fee November Amount -€9.90 Status Open',
            'Booking date 11/20/2026 Account Business account Counterparty Example Ltd. Payment reference Invoice 2026-0006 '
            + 'Amount €1,189.99 Status Matched',
            // a suggestion of it awaits an approval
            'Booking date 11/11/2026 Account Business account Counterparty Example Ltd. Payment reference Invoice 2026-0007 '
            + 'Amount €1,190.00 Status Awaiting approval',
            'Booking date 11/05/2026 Account Business account Counterparty Sample Corp Payment reference Invoice 2026-0005 '
            + 'Amount €800.00 Status Awaiting approval',
            'Booking date 11/03/2026 Account Business account Counterparty Property management Miller Payment reference Rent November '
            + 'Amount -€850.00 Status Open',
            'Booking date 11/02/2026 Account Business account Counterparty Jane Doe Payment reference Share capital deposit '
            + 'Amount €25,000.00 Status Awaiting approval'
        ]);
        // the period in the header of the booking date
        expect(getFilters(root)).toEqual(['Booking date: Nov 1, 2026 – Nov 30, 2026']);
    });

    test('imports a statement in a dialog into the account shown, for a user who may import one', async () => {
        const [, root] = await render();
        expect(BankTestingUtilities.getText(root)).not.toContain('Import a statement');

        const fixture: ComponentFixture<ImportingHostComponent> = TestBed.createComponent(ImportingHostComponent);
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        const importingRoot: HTMLElement = fixture.nativeElement as HTMLElement;
        await BankTestingUtilities.select(fixture, importingRoot, 'Filter Account', 'Reserve account (DE02 1203 0000 0000 2020 51)');
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        FormTestingUtilities.click(importingRoot, 'Import a statement');
        // the dialog loads its code first, and then the accounts to choose from
        const dialog: HTMLDialogElement = await vi.waitFor(async () => {
            await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
            const opened: HTMLDialogElement | undefined = findDialog();
            if (opened?.querySelector('input[type="file"]') == undefined) {
                throw new Error('The dialog did not open.');
            }
            return opened;
        });
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Import a statement');
        expect(BankTestingUtilities.getText(dialog)).toContain('Reserve account (DE02 1203 0000 0000 2020 51)');

        FormTestingUtilities.click(dialog, 'Close');
        await BankTestingUtilities.render(fixture);
        expect(findDialog()).toBeUndefined();
    });

    test('shows the current month for a period set to undefined, as a router binding its data to the inputs does', async () => {
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        fixture.componentRef.setInput('period', undefined);

        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&from=2026-11-01&until=2026-11-30');
        expect(getRows(fixture.nativeElement as HTMLElement)).not.toEqual(['Nothing found.']);
    });

    test('has the api filter the transactions by any of the match statuses chosen in the header of the status', async () => {
        const [fixture, root] = await render();

        await BankTestingUtilities.select(fixture, root, 'Filter Status', 'Matched');
        let requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.getAll('matchStatus')).toEqual(['MATCHED']);
        expect(getRows(root).map(row => row.slice(0, 23))).toEqual(['Booking date 11/20/2026']);

        // the list stays open for another choice
        [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent.trim() === 'Awaiting approval')?.click();
        await BankTestingUtilities.render(fixture);
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.getAll('matchStatus')).toEqual(['AWAITING_APPROVAL', 'MATCHED']);
        expect(getFilters(root)).toEqual(['Booking date: Nov 1, 2026 – Nov 30, 2026', 'Status: Awaiting approval, Matched']);
    });

    test('shows every day once the user removes the period of the header of the booking date', async () => {
        const [fixture, root] = await render();

        root.querySelector<HTMLButtonElement>('ui-table-footer li button')?.click();
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20');
        expect(getFilters(root)).toEqual([]);
    });

    test('takes its filters from the query of a link, as a router binding its data to the inputs does', async () => {
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        // ?status=OPEN&period=all, the transactions a person still has to match
        fixture.componentRef.setInput('status', BankTransactionMatchStatus.OPEN);
        fixture.componentRef.setInput('period', 'all');
        let requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&matchStatus=OPEN');
        expect(getFilters(root)).toEqual(['Status: Open']);

        // ?status=OPEN&status=AWAITING_APPROVAL, every one with something left to match
        fixture.componentRef.setInput('status', [BankTransactionMatchStatus.AWAITING_APPROVAL, BankTransactionMatchStatus.OPEN]);
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20&matchStatus=OPEN&matchStatus=AWAITING_APPROVAL');

        // a value that is no match status filters nothing
        fixture.componentRef.setInput('status', 'CLOSED');
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=20');
    });

    test('shows the first page alone in compact, by the filters of its inputs, like on a dashboard', async () => {
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        fixture.componentRef.setInput('compact', true);
        fixture.componentRef.setInput('pageSize', 5);
        fixture.componentRef.setInput('status', BankTransactionMatchStatus.OPEN);
        fixture.componentRef.setInput('period', 'all');
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/transactions?matchStatus=OPEN`]: { status: 200, body: toJson({ items: TRANSACTION_DETAILS.slice(0, 5), totalAmount: 26 }) }
        };
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, answers);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(findTransactionsRequest(requests)?.request.params.toString()).toBe('page=1&limit=5&matchStatus=OPEN');
        expect(getRows(root)).toHaveLength(5);
        // no filter in the headers
        expect(root.querySelector('thead button')).toBeNull();
        expect(root.querySelector('ui-pagination')).toBeNull();
        // nothing opens below the rows
        expect(root.querySelector('tbody button')).toBeNull();
    });

    test('takes the defaults of its filters and of compact from provideBankConfig, also for a filter set to undefined', async () => {
        TestBed.configureTestingModule({
            providers: [provideBankConfig({ ...BANK_URLS, transactionStatusFilter: [BankTransactionMatchStatus.OPEN], compactTransactions: true })]
        });
        const fixture: ComponentFixture<BankTransactionsComponent> = TestBed.createComponent(BankTransactionsComponent);
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(findTransactionsRequest(requests)?.request.params.toString()).toContain('matchStatus=OPEN');
        expect(root.querySelector('thead button')).toBeNull();

        // a router binding its query sets the inputs its link has no value of to undefined
        fixture.componentRef.setInput('compact', false);
        fixture.componentRef.setInput('status', undefined);
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(getFilters(root)).toEqual(['Booking date: Nov 1, 2026 – Nov 30, 2026', 'Status: Open']);
    });

    test('says when the tenant has no bank account yet, without a table', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BankTestingUtilities.settle(fixture, {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] }
        });

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(BankTestingUtilities.getText(root)).toContain('There is no bank account yet.');
        expect(root.querySelector('ui-table')).toBeNull();
    });

    test('leaves out the account while only one is in use, showing the transactions of every account', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) }
        });

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(BankTestingUtilities.getText(root.querySelector('thead'))).not.toContain('Account');
        expect(getRows(root)[0]).not.toContain('Business account');
        expect(findTransactionsRequest(requests)?.request.params.has('accountId')).toBe(false);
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

    test('loads the transactions of the account chosen in the header of its column', async () => {
        const [fixture, root] = await render();

        await BankTestingUtilities.select(fixture, root, 'Filter Account', 'Reserve account (DE02 1203 0000 0000 2020 51)');
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(findTransactionsRequest(requests)?.request.params.get('accountId')).toBe(IDS.reserve);
        expect(getRows(root)).toEqual(['Nothing found.']);
    });

    test('shows a transaction opened from the table with its matches, a match reversed folded with its reversal', async () => {
        const [fixture, root] = await render();

        const details: HTMLElement = await open(fixture, root, '11/03/2026');

        expect(document.querySelector('dialog[open] h2')?.textContent.trim()).toBe('Transaction of 11/03/2026');
        expect(BankTestingUtilities.getText(details.querySelector('ui-data-list'))).toBe(
            'Amount -€850.00 Open -€850.00 Booking date 11/03/2026 Value date 11/03/2026 Counterparty Property management Miller '
            + 'Payment reference Rent November Reference of the bank REF-0003'
        );
        // the expense named as the bookkeeping answers it, its match and the reversal of it folded into one line, as they
        // cancel each other out
        expect(BankTestingUtilities.getText(details.querySelector(':scope > section ui-summary')))
            .toBe('Reversed: Expense R-2026-11 Property management Miller, €850.00');
        expect([...details.querySelectorAll(':scope > section ngx-bank-transaction-match')].map(match => BankTestingUtilities.getText(match))).toEqual([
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
        expect(details.querySelector('[role="alert"]')?.textContent).toBe('');
    });

    test('downloads the pdf of the invoice a match names, by the name the api gives it', async () => {
        const [fixture, root] = await render();
        const details: HTMLElement = await open(fixture, root, '11/05/2026');
        const save: MockInstance<typeof BankFileUtilities.save> = vi.spyOn(BankFileUtilities, 'save').mockImplementation(() => undefined);

        FormTestingUtilities.click(details.querySelector(':scope > section li') ?? details, 'Document');
        await BankTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'GET', url: `${INVOICING_BASE_URL}/invoices/${IDS.invoice5}/pdf` })
            .flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }), {
                headers: { 'content-disposition': 'attachment; filename="2026-0005.pdf"' }
            });
        await BankTestingUtilities.render(fixture);

        await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
        expect(save.mock.calls[0]?.[0].name).toBe('2026-0005.pdf');
        expect(save.mock.calls[0]?.[0].content).toBeInstanceOf(Blob);
        save.mockRestore();
    });

    test('shows the payment difference a match accepts as paid of its invoice, and no matching once nothing is open', async () => {
        const [fixture, root] = await render();

        const details: HTMLElement = await open(fixture, root, '11/20/2026');

        expect(BankTestingUtilities.getText(details.querySelector(':scope > section li'))).toBe(
            'Invoice 2026-0006 Example Ltd. €1,189.99 Document Reverse Payment difference €0.01 '
            + 'Confirmed by 5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b on 11/21/2026'
        );
        expect(BankTestingUtilities.getText(details.querySelector('ui-data-list'))).toContain('Open €0.00');
        expect(details.querySelector('ngx-bank-matching')).toBeNull();
    });

    test('shows what was paid in another currency, and what a match pays of an expense in it', async () => {
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/transactions`]: BankBackendUtilities
                .getPage([{ transaction: CARD_PAYMENT, openAmount: '0', awaitingApproval: false }]),
            [`GET ${BANK_BASE_URL}/matches?transactionId=${IDS.cardPayment}`]: BankBackendUtilities.getPage([CARD_MATCH])
        };
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BankTestingUtilities.settle(fixture, answers);
        const details: HTMLElement = await open(fixture, fixture.nativeElement as HTMLElement, '11/14/2026', answers);

        expect(BankTestingUtilities.getText(details.querySelector('ui-data-list'))).toContain('Amount -€87.50 Paid in another currency -$100.00 Open €0.00');
        expect(BankTestingUtilities.getText(details.querySelector('ul'))).toContain('Expense EC-2026-31 Example Cloud Inc. €87.50');
        expect(BankTestingUtilities.getText(details.querySelector('ul'))).toContain('Paid of the expense $100.00');
    });

    test('reverses a match after the user confirmed it, and shows the transaction open again', async () => {
        const [fixture, root] = await render();
        const details: HTMLElement = await open(fixture, root, '11/05/2026');
        expect(BankTestingUtilities.getText(details.querySelector(':scope > section li')))
            .toBe('Invoice 2026-0005 Sample Corp €500.00 Document Reverse Confirmed by 5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b on 11/06/2026');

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
    });

    test('reverses nothing after cancelling, and keeps the question open when the api refuses', async () => {
        const [fixture, root] = await render();
        const details: HTMLElement = await open(fixture, root, '11/05/2026');

        FormTestingUtilities.click(await openReversal(details), 'Cancel');
        await fixture.whenStable();
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        const dialog: HTMLDialogElement = await openReversal(details);
        FormTestingUtilities.click(dialog, 'Reverse');
        await BankTestingUtilities.render(fixture);
        const message: string = 'The match d4000000-0000-4000-8000-000000000001 is reversed already.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});

        expect(errors).toEqual([expect.objectContaining({ status: 409, error: body })]);
        expect(dialog.open).toBe(true);
        expect(details.querySelector(':scope > section p[role="status"]')?.textContent.trim()).toBe('');
    });
});