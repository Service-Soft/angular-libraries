import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BankTransactionModel, ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { APPROVAL_REQUESTS_BASE_URL, APPROVED_INVOICE_SUGGESTION, BANK_BASE_URL, BANK_URLS, BOOKKEEPING_BASE_URL, CAPITAL, CARD_MATCH, CARD_PAYMENT, FEE, IDS, INVOICE_MATCH, INVOICE_PAYMENT, INVOICING_BASE_URL, PARTIAL_PAYMENT, RENT, SHORT_PAYMENT, toJson, VAT_PAYMENT_QUESTION } from '../fixtures/bank.fixtures';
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

function findDialog(): HTMLDialogElement {
    const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
    if (dialog == undefined) {
        throw new Error('No dialog opened.');
    }
    return dialog;
}

// the form of a match by hand, once it loaded and searched the targets of its type
async function openForm(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root, 'Match by hand').click();
    const form: HTMLDialogElement = await waitForDialog();
    await vi.waitFor(() => {
        TestBed.tick();
        expect(FormTestingUtilities.findInput(form, 'amount')).not.toBeNull();
        // each field loads its component, the select of the type and the search of the target as well
        expect(form.querySelectorAll('[role="combobox"]')).toHaveLength(2);
        findTarget(form);
    });
    return form;
}

// the search of the targets runs a moment after the user stopped typing, which is waited for before it is answered
async function settleSearch(
    fixture: ComponentFixture<HostComponent>,
    answers: Record<string, FakeAnswer> = BankBackendUtilities.getAnswers()
): Promise<TestRequest[]> {
    await new Promise(resolve => setTimeout(resolve, 350));
    return await BankTestingUtilities.settle(fixture, answers);
}

// the input of the target, a select searched by typing, named by its label
function findTarget(form: HTMLElement): HTMLInputElement {
    const label: HTMLLabelElement | undefined = [...form.querySelectorAll('label')]
        .find(candidate => candidate.textContent.replace('*', '').trim() === 'Invoice, expense or account');
    const target: HTMLInputElement | null = form.querySelector<HTMLInputElement>(`input[role="combobox"][aria-labelledby="${label?.id ?? ''}"]`);
    if (target == undefined) {
        throw new Error('There is no target.');
    }
    return target;
}

// an account of the books found by its number and chosen, with the requests that followed
async function chooseAccount(
    fixture: ComponentFixture<HostComponent>,
    form: HTMLDialogElement,
    account: string,
    answers: Record<string, FakeAnswer> = BankBackendUtilities.getAnswers(),
    isFirst: boolean = true
): Promise<TestRequest[]> {
    if (isFirst) {
        await BankTestingUtilities.select(fixture, form, 'Match with', 'Account of the books');
        await settleSearch(fixture);
    }
    const target: HTMLInputElement = findTarget(form);
    target.focus();
    target.value = account.slice(0, 4);
    target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await settleSearch(fixture);
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent.trim() === account)?.click();
    // the select searches again without the text, and the field of the VAT loads its component before it asks the api
    return [...await settleSearch(fixture, answers), ...await settleSearch(fixture, answers)];
}

// an expense chosen, whose request and the searches after it are left to the test
async function chooseExpense(
    fixture: ComponentFixture<HostComponent>,
    form: HTMLDialogElement,
    expense: string,
    isFirst: boolean = true
): Promise<void> {
    if (isFirst) {
        await BankTestingUtilities.select(fixture, form, 'Match with', 'Expense');
        await settleSearch(fixture);
    }
    const target: HTMLInputElement = findTarget(form);
    target.focus();
    target.value = expense.slice(0, 4);
    target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await settleSearch(fixture);
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent.trim() === expense)?.click();
}

// what the form sends once it is submitted
async function propose(form: HTMLDialogElement): Promise<unknown> {
    FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
    const request: TestRequest = await vi.waitFor(() => {
        TestBed.tick();
        return TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: APPROVAL_REQUESTS_BASE_URL });
    });
    return request.request.body;
}

async function waitForVatField(form: HTMLElement): Promise<HTMLElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const field: HTMLElement | null = form.querySelector('ngx-match-vat-field');
        if (field?.querySelector('[role="combobox"]') == undefined) {
            throw new Error('The question about the VAT does not show.');
        }
        return field;
    });
}

async function waitForDialog(): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        return findDialog();
    });
}

describe('BankMatchingComponent', () => {
    let removeModalDialogs: () => void;
    // the errors the ErrorHandler of the app got.
    let errors: unknown[];

    beforeEach(() => {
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
        expect(BankTestingUtilities.getText(root.querySelector('section > ui-list'))).toBe('No suggestion waits for a decision.');
        // the review stays, with the outcome of the decision
        expect(BankTestingUtilities.getText(root.querySelector('ngx-approval-request'))).toContain('The action ran.');
    });

    test('proposes a match by hand in a dialog with an expense of the bookkeeping, and the amount in the decimals of the currency', async () => {
        const [fixture, root] = await render();
        const form: HTMLDialogElement = await openForm(fixture, root);
        expect(FormTestingUtilities.getText(form, 'h2')).toBe('Match by hand');
        expect(FormTestingUtilities.findInput(form, 'amount')?.value).toBe('1190');

        await BankTestingUtilities.select(fixture, form, 'Match with', 'Expense');
        await settleSearch(fixture);
        // a part of the supplier, like a user types it, and the option it finds clicked
        const target: HTMLInputElement = findTarget(form);
        target.focus();
        target.value = 'Miller';
        target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        const searches: TestRequest[] = await settleSearch(fixture);
        expect(BankTestingUtilities.findRequests(searches, `${BOOKKEEPING_BASE_URL}/expenses`).at(-1)?.request.params.get('search')).toBe('Miller');
        [...document.querySelectorAll<HTMLElement>('[role="option"]')]
            .find(option => option.textContent.trim() === 'R-2026-11 Property management Miller')
            ?.click();
        await settleSearch(fixture);
        // the chosen expense keeps its label once the search starts over
        expect(target.value).toBe('R-2026-11 Property management Miller');

        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'amount'), '100.5');
        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'reason'), ' Paid twice ');
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
        const request: TestRequest = await vi.waitFor(() => {
            TestBed.tick();
            return TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: APPROVAL_REQUESTS_BASE_URL });
        });
        expect(request.request.body).toEqual({
            action: 'bank.match',
            input: { transactionId: IDS.invoicePayment, targetType: 'EXPENSE', targetId: IDS.rentExpense, amount: '100.50' },
            reason: 'Paid twice'
        });
        // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
        request.flush(toJson({ request: APPROVED_INVOICE_SUGGESTION.request, decision: null }));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        await vi.waitFor(() => expect(root.querySelector('p[role="status"]')?.textContent.trim())
            .toBe('The match was proposed. It is recorded once a person who confirms matches approves it.'));
        expect(document.querySelector('dialog[open]')).toBeNull();
    });

    test('offers the issued invoices with something open, and proposes nothing above what of the transaction is open', async () => {
        const [fixture, root] = await render();
        const form: HTMLDialogElement = await openForm(fixture, root);
        const requests: TestRequest[] = await settleSearch(fixture);

        const [invoices] = BankTestingUtilities.findRequests(requests, `${INVOICING_BASE_URL}/invoices`);
        expect(invoices?.request.params.toString()).toBe('page=1&limit=20&issued=true&open=true&type=INVOICE');
        const target: HTMLInputElement = findTarget(form);
        target.value = '2026-0007';
        target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        await settleSearch(fixture);
        [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(option => option.textContent.trim() === '2026-0007 Example Ltd.')?.click();
        await settleSearch(fixture);
        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'amount'), '1190.01');
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
        await BankTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(findDialog()).toBe(form);
    });

    test('offers the credit notes with something left to pay back for money paid', async () => {
        const getOffered: () => string[] = () => [...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim());
        const [fixture, root] = await render(FEE);
        const form: HTMLDialogElement = await openForm(fixture, root);
        const target: HTMLInputElement = findTarget(form);
        target.focus();
        target.value = '2026';
        target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        await settleSearch(fixture);

        expect(getOffered()).toContain('Credit note 2026-0006-C1 Example Ltd.');
        expect(getOffered()).not.toContain('2026-0007 Example Ltd.');
    });

    test('offers the open accounts of the books the api finds, which a person always confirms', async () => {
        const [fixture, root] = await render();
        const form: HTMLDialogElement = await openForm(fixture, root);

        await BankTestingUtilities.select(fixture, form, 'Match with', 'Account of the books');
        let requests: TestRequest[] = await settleSearch(fixture);
        expect(BankTestingUtilities.findRequests(requests, `${BOOKKEEPING_BASE_URL}/accounts`).at(-1)?.request.params.toString())
            .toBe('open=true');
        expect(form.textContent).toContain('A match with an account of the books is never approved automatically.');
        const target: HTMLInputElement = findTarget(form);
        target.focus();
        target.value = '1';
        target.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        requests = await settleSearch(fixture);

        expect(BankTestingUtilities.findRequests(requests, `${BOOKKEEPING_BASE_URL}/accounts`).at(-1)?.request.params.toString())
            .toBe('search=1&open=true');
        // the money in transit, not the clearing account, which is closed
        expect([...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim())).toEqual(['1360 Money in transit']);
    });

    test('asks what the VAT of a payment booked to an account is, and proposes it with the answer', async () => {
        const [fixture, root] = await render(FEE);
        const form: HTMLDialogElement = await openForm(fixture, root);
        const requests: TestRequest[] = await chooseAccount(fixture, form, '4970 Bank fees');

        const [question] = BankTestingUtilities.findRequests(requests, `${BOOKKEEPING_BASE_URL}/vat-payment-question`);
        expect(question?.request.params.toString()).toBe(`accountId=${IDS.feesAccount}&transactionId=${IDS.fee}`);
        const field: HTMLElement = await waitForVatField(form);
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
        await BankTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        // one whose invoice states VAT says what to do instead, and isn't sent
        await BankTestingUtilities.select(fixture, form, 'Does this payment hold VAT?', 'Its invoice states VAT');
        expect(BankTestingUtilities.getText(field.querySelector('[role="status"]'))).toContain('Record it as an expense, which deducts the VAT');
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
        await BankTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(BankTestingUtilities.getText(field)).toContain('This payment needs an expense. Record its invoice as one, then choose "Expense" above.');

        await BankTestingUtilities.select(fixture, form, 'Does this payment hold VAT?', 'No VAT applies');
        expect(field.querySelector('[role="status"]')?.textContent).toBe('');
        expect(BankTestingUtilities.getText(field)).toContain('Such as the charges of a bank in Germany');
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
        const request: TestRequest = await vi.waitFor(() => {
            TestBed.tick();
            return TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: APPROVAL_REQUESTS_BASE_URL });
        });
        expect(request.request.body).toMatchObject({
            input: { transactionId: IDS.fee, targetType: 'ACCOUNT', targetId: IDS.feesAccount, amount: '9.90', vatKind: 'NONE' }
        });
    });

    test('starts with the answer given last, and forgets it with another account or type', async () => {
        const [fixture, root] = await render(FEE);
        const form: HTMLDialogElement = await openForm(fixture, root);
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-question?accountId=${IDS.feesAccount}`]: {
                status: 200,
                body: toJson({ ...VAT_PAYMENT_QUESTION, proposedKind: 'NONE' })
            }
        };
        await chooseAccount(fixture, form, '4970 Bank fees', answers);
        const field: HTMLElement = await waitForVatField(form);
        expect(BankTestingUtilities.getText(field)).toContain('Filled in as for the last payment to this recipient on this account.');
        await BankTestingUtilities.select(fixture, form, 'Does this payment hold VAT?', 'You owe the VAT, or the supplier is based abroad');
        expect(BankTestingUtilities.getText(field)).not.toContain('Filled in as for the last payment');

        // the money in transit isn't asked about
        await chooseAccount(fixture, form, '1360 Money in transit', answers, false);
        expect(BankTestingUtilities.getText(form)).not.toContain('Does this payment hold VAT?');
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
        const request: TestRequest = await vi.waitFor(() => {
            TestBed.tick();
            return TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: APPROVAL_REQUESTS_BASE_URL });
        });
        expect(request.request.body).toMatchObject({ input: { targetId: IDS.transitAccount } });
        expect(request.request.body).not.toHaveProperty('input.vatKind');
    });

    test('asks whether money received is for something sold, which its invoice says', async () => {
        const [fixture, root] = await render(INVOICE_PAYMENT);
        const form: HTMLDialogElement = await openForm(fixture, root);
        await chooseAccount(fixture, form, '8820 Assets sold');
        const field: HTMLElement = await waitForVatField(form);
        const question: string = 'Is this payment for something you sold?';
        for (const answer of ['Yes, something with VAT', 'Yes, something exempt from VAT']) {
            await BankTestingUtilities.select(fixture, form, question, answer);
            expect(BankTestingUtilities.getText(field.querySelector('[role="status"]')))
                .toContain('Match the payment with its invoice or credit note instead. If there is none, match it with a clearing account.');
            FormTestingUtilities.click(form.querySelector('form') ?? form, 'Propose the match');
            await BankTestingUtilities.render(fixture);
            TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
            expect(BankTestingUtilities.getText(field)).toContain('This payment is for something sold. Match it with its invoice or a clearing account.');
        }

        await BankTestingUtilities.select(fixture, form, question, 'No, nothing was sold');
        expect(BankTestingUtilities.getText(field.querySelector('[role="status"]'))).toBe('');
        expect(await propose(form)).toMatchObject({ input: { targetId: IDS.assetSalesAccount, vatKind: 'NONE' } });
    });

    test('asks nothing where the api has no such route', async () => {
        const [paid, paidRoot] = await render(FEE);
        const paidForm: HTMLDialogElement = await openForm(paid, paidRoot);
        const asked: TestRequest[] = await chooseAccount(paid, paidForm, '4970 Bank fees', {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-question?accountId=${IDS.feesAccount}`]: { status: 404 }
        });
        expect(BankTestingUtilities.findRequests(asked, `${BOOKKEEPING_BASE_URL}/vat-payment-question`)).toHaveLength(1);
        expect(BankTestingUtilities.getText(paidForm)).not.toContain('Does this payment hold VAT?');
        expect(errors).toEqual([]);
    });

    test('matches nothing more by hand once nothing of the transaction is open', async () => {
        const [, root] = await render(SHORT_PAYMENT);

        expect(BankTestingUtilities.getText(root.querySelector('div > p'))).toBe('The transaction is matched in full.');
        expect(DomTestingUtilities.findButton(root, 'Match by hand').disabled).toBe(true);
    });

    test('fills in what a payment pays of an expense in another currency with what the bank says, and sends it', async () => {
        const [fixture, root] = await render(CARD_PAYMENT);
        const form: HTMLDialogElement = await openForm(fixture, root);
        expect(FormTestingUtilities.findInput(form, 'targetAmount')).toBeNull();
        await chooseExpense(fixture, form, 'EC-2026-31 Example Cloud Inc.');
        await settleSearch(fixture);

        const paid: HTMLInputElement | null = await vi.waitFor(() => {
            TestBed.tick();
            const input: HTMLInputElement | null = FormTestingUtilities.findInput(form, 'targetAmount');
            expect(input?.value).toBe('100');
            return input;
        });
        expect(paid?.required).toBe(true);
        expect(form.textContent).toContain('Paid of the expense, in USD');
        expect(form.textContent).toContain('At the rate the expense was recorded at, €87.50 are about $101.50.');
        await expect(propose(form)).resolves.toMatchObject({
            input: { transactionId: IDS.cardPayment, targetType: 'EXPENSE', targetId: IDS.softwareExpense, amount: '87.50', targetAmount: '100.00' }
        });
    });

    test('asks for what a rest of a payment pays of an expense in another currency, which the bank doesn\'t say', async () => {
        const answers: Record<string, FakeAnswer> = {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/matches?transactionId=${IDS.cardPayment}`]: BankBackendUtilities
                .getPage([{ ...CARD_MATCH, amount: '50', targetAmount: '57' }])
        };
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        fixture.componentRef.setInput('transaction', CARD_PAYMENT);
        await BankTestingUtilities.settle(fixture, answers);
        const form: HTMLDialogElement = await openForm(fixture, fixture.nativeElement as HTMLElement);
        await chooseExpense(fixture, form, 'EC-2026-31 Example Cloud Inc.');
        await settleSearch(fixture);

        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.findInput(form, 'targetAmount')).not.toBeNull();
        });
        expect(FormTestingUtilities.findInput(form, 'targetAmount')?.value).toBe('');
        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(form, 'targetAmount'), '43');
        await expect(propose(form)).resolves.toMatchObject({ input: { amount: '37.50', targetAmount: '43.00' } });
    });

    test('drops what it pays of an expense in another currency with another target, also before that one loaded', async () => {
        const [fixture, root] = await render(CARD_PAYMENT);
        const form: HTMLDialogElement = await openForm(fixture, root);
        await chooseExpense(fixture, form, 'EC-2026-31 Example Cloud Inc.');
        await settleSearch(fixture);
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.findInput(form, 'targetAmount')).not.toBeNull();
        });
        await chooseExpense(fixture, form, 'R-2026-11 Property management Miller', false);

        // the request of the other expense stays open
        await vi.waitFor(() => {
            TestBed.tick();
            expect(FormTestingUtilities.findInput(form, 'targetAmount')).toBeNull();
        });
        await expect(propose(form)).resolves.toEqual({
            action: 'bank.match',
            input: { transactionId: IDS.cardPayment, targetType: 'EXPENSE', targetId: IDS.rentExpense, amount: '87.50' }
        });
    });

    test('has the api suggest matches again, and hands its refusal to the error handler', async () => {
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
        expect(errors).toEqual([expect.objectContaining({ status: 409, error: body })]);
    });
});