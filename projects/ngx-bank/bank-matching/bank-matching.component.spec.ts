import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BankTransactionModel, ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { APPROVAL_REQUESTS_BASE_URL, APPROVED_INVOICE_SUGGESTION, BANK_BASE_URL, BANK_URLS, BOOKKEEPING_BASE_URL, CAPITAL, IDS, INVOICE_MATCH, INVOICE_PAYMENT, INVOICING_BASE_URL, PARTIAL_PAYMENT, RENT, toJson } from '../fixtures/bank.fixtures';
import { BankMatchingComponent } from './bank-matching.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-matching [transaction]="transaction()" />',
    imports: [BankMatchingComponent]
})
class HostComponent {
    readonly transaction: InputSignal<BankTransactionModel> = input(INVOICE_PAYMENT);
}

async function render(transaction: BankTransactionModel = INVOICE_PAYMENT): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('transaction', transaction);
    const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getSuggestions(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ngx-bank-match-suggestion')].map(suggestion => BankTestingUtilities.getText(suggestion));
}

function getForm(root: HTMLElement): HTMLElement {
    const form: HTMLElement | null = root.querySelector('ngx-bank-manual-match');
    if (form == undefined) {
        throw new Error('There is no form.');
    }
    return form;
}

async function waitForDialog(): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (dialog == undefined) {
            throw new Error('No dialog opened.');
        }
        return dialog;
    });
}

describe('BankMatchingComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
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
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('shows what is open, and the suggestions the api has for the transaction with their score, reasons and amount', async () => {
        const [, root, requests] = await render();

        const [matches] = BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/matches`);
        expect(matches?.request.params.toString()).toBe(`page=1&limit=100&transactionId=${IDS.invoicePayment}`);
        expect(BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/transactions/${IDS.invoicePayment}/suggestions`)).toHaveLength(1);
        // nothing of the other transactions, like their approval requests
        expect(BankTestingUtilities.findRequests(requests, APPROVAL_REQUESTS_BASE_URL)).toHaveLength(0);
        expect(BankTestingUtilities.getText(root.querySelector('div > p'))).toBe('€1,190.00 of €1,190.00 are open.');
        expect(getSuggestions(root)).toEqual([
            'Invoice €1,190.00 Score 85% Review Match 1190 EUR paid by Example Ltd. on 2026-11-11 with the invoice 2026-0007. '
            + 'Why The payer names the invoice number The amount is what is open'
        ]);
    });

    test('shows the payment difference approving a suggestion accepts as paid of its invoice', async () => {
        const [, root] = await render(PARTIAL_PAYMENT);

        expect(BankTestingUtilities.getText(root.querySelector('div > p'))).toBe('€300.00 of €800.00 are open.');
        expect(getSuggestions(root)).toEqual([
            'Invoice €300.00 Score 75% Review Match 300 EUR paid by Sample Corp on 2026-11-05 with the invoice 2026-0005. '
            + 'Payment difference €0.01 '
            + 'Why The payer names the invoice number The counterparty has the name of the recipient or supplier'
        ]);
    });

    test('says what of money paid is open with the sign of its amount', async () => {
        const [, root] = await render(RENT);

        // the match of the rent was reversed, so all of it is open again
        expect(BankTestingUtilities.getText(root.querySelector('div > p'))).toBe('-€850.00 of -€850.00 are open.');
    });

    test('marks a suggestion of an account as one a person confirms', async () => {
        const [, root] = await render(CAPITAL);

        expect(getSuggestions(root)).toEqual([
            'Account of the books Confirmed by a person €25,000.00 Score 100% Review '
            + 'Match 25000 EUR of Jane Doe on 2026-11-02 with 0800 Subscribed capital. '
            + 'Why A rule of the books names the counterparty or the text '
            + 'A match with an account of the books is never approved automatically.'
        ]);
    });

    test('reviews a suggestion with ngx-approval-requests by its request, and shows the match once it is approved there', async () => {
        const [fixture, root] = await render();

        root.querySelector<HTMLButtonElement>(`button[aria-label="Review: ${'Match 1190 EUR paid by Example Ltd. on 2026-11-11 with the invoice 2026-0007.'}"]`)?.click();
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(BankTestingUtilities.findRequests(requests, `${APPROVAL_REQUESTS_BASE_URL}/${IDS.invoiceSuggestion}`)).toHaveLength(1);
        const review: HTMLElement | null = root.querySelector('ngx-approval-request');
        // headed below the suggestions it is opened from
        expect(review?.querySelector('h3')?.textContent.trim()).toBe('Match 1190 EUR paid by Example Ltd. on 2026-11-11 with the invoice 2026-0007.');

        FormTestingUtilities.click(review ?? root, 'Approve');
        FormTestingUtilities.click(await waitForDialog(), 'Approve');
        await BankTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${APPROVAL_REQUESTS_BASE_URL}/${IDS.invoiceSuggestion}/approve` })
            .flush(toJson(APPROVED_INVOICE_SUGGESTION));
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/matches?transactionId=${IDS.invoicePayment}`]: BankBackendUtilities.getPage([INVOICE_MATCH]),
            [`GET ${BANK_BASE_URL}/transactions/${IDS.invoicePayment}/suggestions`]: { status: 200, body: [] }
        };
        await BankTestingUtilities.settle(fixture, answers);

        expect(BankTestingUtilities.getText(root.querySelector('div > p'))).toBe('The transaction is matched in full.');
        expect(BankTestingUtilities.getText(root.querySelector('section > ul'))).toBe('No suggestion waits for a decision.');
        // the review stays, with the outcome of the decision
        expect(BankTestingUtilities.getText(root.querySelector('ngx-approval-request'))).toContain('The action ran.');
    });

    test('proposes a match by hand with an expense of the bookkeeping, and the amount in the decimals of the currency', async () => {
        const [fixture, root] = await render();
        const form: HTMLElement = getForm(root);
        expect(FormTestingUtilities.findInput(form, 'amount')?.value).toBe('1190');

        await BankTestingUtilities.select(fixture, form, 'Match with', 'Expense');
        // a part of the supplier, like a user types it, and the option it finds clicked
        const target: HTMLInputElement | null = FormTestingUtilities.findInput(form, 'target');
        if (target == undefined) {
            throw new Error('There is no target.');
        }
        target.focus();
        target.value = 'Miller';
        target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        const searches: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(BankTestingUtilities.findRequests(searches, `${BOOKKEEPING_BASE_URL}/expenses`).at(-1)?.request.params.get('search')).toBe('Miller');
        [...document.querySelectorAll<HTMLElement>('[role="option"]')]
            .find(option => option.textContent.trim() === 'R-2026-11 Property management Miller')
            ?.click();
        // the label of the expense chosen is no search, which the api would find nothing for
        const afterChoosing: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(BankTestingUtilities.findRequests(afterChoosing, `${BOOKKEEPING_BASE_URL}/expenses`)).toHaveLength(0);
        expect(target.value).toBe('R-2026-11 Property management Miller');

        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'amount'), '100.5');
        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'reason'), ' Paid twice ');
        FormTestingUtilities.click(form, 'Propose the match');
        await BankTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: APPROVAL_REQUESTS_BASE_URL });
        expect(request.request.body).toEqual({
            action: 'bank.match',
            input: { transactionId: IDS.invoicePayment, targetType: 'EXPENSE', targetId: IDS.rentExpense, amount: '100.50' },
            reason: 'Paid twice'
        });
        // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
        request.flush(toJson({ request: APPROVED_INVOICE_SUGGESTION.request, decision: null }));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(form.querySelector('p[role="status"]')?.textContent.trim())
            .toBe('The match was proposed. It is recorded once a person who confirms matches approves it.');
    });

    test('offers the issued invoices with something open, and proposes nothing above what of the transaction is open', async () => {
        const [fixture, root, requests] = await render();
        const form: HTMLElement = getForm(root);

        const [invoices] = BankTestingUtilities.findRequests(requests, `${INVOICING_BASE_URL}/invoices`);
        expect(invoices?.request.params.toString()).toBe('page=1&limit=20&issued=true&open=true&type=INVOICE');
        await BankTestingUtilities.choose(fixture, FormTestingUtilities.findInput(form, 'target'), '2026-0007 Example Ltd.');
        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'amount'), '1190.01');
        FormTestingUtilities.click(form, 'Propose the match');
        await BankTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
    });

    test('offers the open accounts of the books the api finds', async () => {
        const [fixture, root] = await render();
        const form: HTMLElement = getForm(root);

        await BankTestingUtilities.select(fixture, form, 'Match with', 'Account of the books');
        let requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(BankTestingUtilities.findRequests(requests, `${BOOKKEEPING_BASE_URL}/accounts`).at(-1)?.request.params.toString())
            .toBe('open=true');
        const target: HTMLInputElement | null = FormTestingUtilities.findInput(form, 'target');
        if (target == undefined) {
            throw new Error('There is no target.');
        }
        target.focus();
        target.value = '1';
        target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        requests = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(BankTestingUtilities.findRequests(requests, `${BOOKKEEPING_BASE_URL}/accounts`).at(-1)?.request.params.toString())
            .toBe('search=1&open=true');
        // the money in transit, not the clearing account, which is closed
        expect([...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim())).toEqual(['1360 Money in transit']);
    });

    test('has the api suggest matches again, and shows its message when it refuses', async () => {
        const [fixture, root] = await render();

        FormTestingUtilities.click(root, 'Suggest matches again');
        await BankTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BANK_BASE_URL}/matches/suggestions` })
            .flush([]);
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(root.querySelector('section p[role="status"]')?.textContent.trim()).toBe('The matches were suggested again.');

        FormTestingUtilities.click(root, 'Suggest matches again');
        await BankTestingUtilities.render(fixture);
        const message: string = 'This application does not match bank transactions with invoices.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});
        expect(BankTestingUtilities.getText(root.querySelector('section [role="alert"]'))).toBe(`Error ${message}`);
    });
});
