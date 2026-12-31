import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { describe, expect, test, vi } from 'vitest';
import { BankMatchModel, BankMatchTargetType, BankStatementImportModel, BankTransactionDetailsModel, BankTransactionStatus, BankTransactionSuggestionModel, InvoiceModel, InvoiceType, PaginationResult, VatPaymentQuestionModel } from 'zibri-contract';

import { APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BANK_URLS, BOOKKEEPING_ACCOUNTS, BOOKKEEPING_BASE_URL, IDS, IMPORT_RESULT, INVOICES, INVOICING_BASE_URL, OPEN_CREDIT_NOTE, OPEN_INVOICES, PARTIAL_MATCH, RENT_EXPENSE, RENT_MATCH, RENT_REVERSAL, SHORT_MATCH, toJson, TRANSACTION_DETAILS, TRANSACTION_SUGGESTIONS, VAT_PAYMENT_QUESTION } from '../fixtures/bank.fixtures';
import { provideBankConfig } from './bank-config.provider';
import { BankMatchTargetOption } from './bank-match-target-option.model';
import { BankService } from './bank.service';

function setup(): [BankService, HttpTestingController] {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBankConfig(BANK_URLS),
            provideApprovalRequestsConfig({ baseUrl: APPROVAL_REQUESTS_BASE_URL })
        ]
    });
    return [TestBed.inject(BankService), TestBed.inject(HttpTestingController)];
}

describe('BankService', () => {
    test('loads a page of the transactions with the filters of the query, its days as days, and answers their dates as Date', async () => {
        const [service, http] = setup();

        const loaded: Promise<PaginationResult<BankTransactionDetailsModel>> = service.resolveTransactions({
            page: 2,
            limit: 20,
            accountId: IDS.business,
            from: new Date('2026-11-01T00:00:00.000Z'),
            until: new Date('2026-11-30T00:00:00.000Z'),
            status: BankTransactionStatus.OPEN,
            awaitingApproval: false
        });
        const request: TestRequest = http.expectOne(({ url }) => url === `${BANK_BASE_URL}/transactions`);
        expect(request.request.params.toString())
            .toBe(`page=2&limit=20&accountId=${IDS.business}&from=2026-11-01&until=2026-11-30&status=OPEN&awaitingApproval=false`);
        request.flush(toJson({ items: TRANSACTION_DETAILS, totalAmount: 26 }));

        await expect(loaded).resolves.toEqual({ items: TRANSACTION_DETAILS, totalAmount: 26 });
        http.verify();
    });

    test('loads matches by their ids in one request, and sends none for no ids', async () => {
        const [service, http] = setup();

        const loaded: Promise<BankMatchModel[]> = service.resolveMatchesById([RENT_MATCH.id, RENT_REVERSAL.id]);
        const request: TestRequest = http.expectOne(({ url }) => url === `${BANK_BASE_URL}/matches`);
        expect(request.request.params.toString()).toBe(`page=1&limit=100&ids=${RENT_MATCH.id}&ids=${RENT_REVERSAL.id}`);
        request.flush(toJson({ items: [RENT_REVERSAL, RENT_MATCH], totalAmount: 2 }));

        await expect(loaded).resolves.toEqual([RENT_REVERSAL, RENT_MATCH]);
        await expect(service.resolveMatchesById([])).resolves.toEqual([]);
        http.verify();
    });

    test('imports a file as the part file of a multipart body, and counts the change', async () => {
        const [service, http] = setup();
        const file: File = new File(['<Document/>'], 'statement-2026-11.xml', { type: 'application/xml' });

        const imported: Promise<BankStatementImportModel> = service.importStatements(file);
        const request: TestRequest = http.expectOne({ method: 'POST', url: `${BANK_BASE_URL}/statements` });
        expect(request.request.body instanceof FormData && request.request.body.get('file')).toEqual(file);
        request.flush(toJson(IMPORT_RESULT));

        await expect(imported).resolves.toEqual(IMPORT_RESULT);
        expect(service.revision()).toBe(1);
    });

    test('loads the suggestions of a transaction below it', async () => {
        const [service, http] = setup();

        const found: Promise<BankTransactionSuggestionModel[]> = service.resolveSuggestions(IDS.partialPayment);
        http.expectOne({ method: 'GET', url: `${BANK_BASE_URL}/transactions/${IDS.partialPayment}/suggestions` })
            .flush(toJson(TRANSACTION_SUGGESTIONS[IDS.partialPayment] ?? []));

        await expect(found).resolves.toEqual(TRANSACTION_SUGGESTIONS[IDS.partialPayment]);
    });

    test('proposes a match of the user as an approval request of the match action, and counts the change', () => {
        const [service, http] = setup();

        void service.proposeMatch(
            { transactionId: IDS.fee, targetType: BankMatchTargetType.EXPENSE, targetId: IDS.rentExpense, amount: '9.90' },
            'Fee of the bank'
        );
        const request: TestRequest = http.expectOne({ method: 'POST', url: APPROVAL_REQUESTS_BASE_URL });
        expect(request.request.body).toEqual({
            action: 'bank.match',
            input: { transactionId: IDS.fee, targetType: BankMatchTargetType.EXPENSE, targetId: IDS.rentExpense, amount: '9.90' },
            reason: 'Fee of the bank'
        });
    });

    test('finds the issued invoices with something open of a search, and the expenses, at their own routes', async () => {
        const [service, http] = setup();

        const invoices: Promise<BankMatchTargetOption[]> = service.findTargets(BankMatchTargetType.INVOICE, '2026');
        const [invoiceSearch, creditNoteSearch] = http.match(({ url }) => url === `${INVOICING_BASE_URL}/invoices`);
        expect(invoiceSearch?.request.params.toString()).toBe('page=1&limit=20&search=2026&issued=true&open=true&type=INVOICE');
        invoiceSearch?.flush(toJson({ items: OPEN_INVOICES, totalAmount: OPEN_INVOICES.length }));
        expect(creditNoteSearch?.request.params.toString()).toBe('page=1&limit=20&search=2026&issued=true&open=true&type=CREDIT_NOTE');
        creditNoteSearch?.flush(toJson({ items: [OPEN_CREDIT_NOTE], totalAmount: 1 }));
        await expect(invoices).resolves.toEqual([
            { id: IDS.invoice7, label: '2026-0007 Example Ltd.' },
            { id: IDS.invoice5, label: '2026-0005 Sample Corp' },
            { id: OPEN_CREDIT_NOTE.id, label: 'Credit note 2026-0006-C1 Example Ltd.' }
        ]);

        // the first ones without a search
        const expenses: Promise<BankMatchTargetOption[]> = service.findTargets(BankMatchTargetType.EXPENSE, '');
        const expenseSearch: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/expenses`);
        expect(expenseSearch.request.params.toString()).toBe('page=1&limit=20');
        expenseSearch.flush(toJson({ items: [RENT_EXPENSE], totalAmount: 1 }));
        await expect(expenses).resolves.toEqual([{ id: IDS.rentExpense, label: 'R-2026-11 Property management Miller' }]);
    });

    test('finds the invoices paid in the direction of a transaction, on further pages too', async () => {
        const [service, http] = setup();
        const selfBilled: InvoiceModel[] = Array.from({ length: 10 }).flatMap((_, index) => OPEN_INVOICES
            .map(invoice => ({ ...invoice, id: `${invoice.id}-${index}`, selfBilled: true })));
        const flush: (type: InvoiceType, page: number, items: InvoiceModel[], totalAmount: number) => Promise<void> = async (type, page, items, totalAmount) => {
            await vi.waitFor(() => http
                .expectOne(({ params }) => params.get('type') === type && params.get('page') === String(page))
                .flush(toJson({ items, totalAmount })));
        };

        const ofReceived: Promise<BankMatchTargetOption[]> = service.findTargets(BankMatchTargetType.INVOICE, '', true);
        await flush(InvoiceType.INVOICE, 1, selfBilled, 21);
        await flush(InvoiceType.INVOICE, 2, OPEN_INVOICES.slice(0, 1), 21);
        await flush(InvoiceType.CREDIT_NOTE, 1, [OPEN_CREDIT_NOTE, { ...OPEN_CREDIT_NOTE, id: 'of-self-billed', selfBilled: true }], 2);
        expect((await ofReceived).map(({ id }) => id)).toEqual([IDS.invoice7, 'of-self-billed']);

        const ofPaid: Promise<BankMatchTargetOption[]> = service.findTargets(BankMatchTargetType.INVOICE, '', false);
        await flush(InvoiceType.INVOICE, 1, OPEN_INVOICES, 2);
        await flush(InvoiceType.CREDIT_NOTE, 1, [OPEN_CREDIT_NOTE], 1);
        expect((await ofPaid).map(({ id }) => id)).toEqual([OPEN_CREDIT_NOTE.id]);
        http.verify();
    });

    test('has the api search the open accounts of the books', async () => {
        const [service, http] = setup();

        const accounts: Promise<BankMatchTargetOption[]> = service.findTargets(BankMatchTargetType.ACCOUNT, '08');
        const search: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/accounts`);
        expect(search.request.params.toString()).toBe('search=08&open=true');
        search.flush(toJson(BOOKKEEPING_ACCOUNTS.slice(0, 1)));
        await expect(accounts).resolves.toEqual([{ id: IDS.capitalAccount, label: '0800 Subscribed capital' }]);

        // every open account without a search
        void service.findTargets(BankMatchTargetType.ACCOUNT, '');
        expect(http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/accounts`).request.params.toString()).toBe('open=true');
    });

    test('finds what to ask about the VAT of a payment, and nothing where the api has no such route', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/vat-payment-question`;

        const question: Promise<VatPaymentQuestionModel | undefined> = service.findVatPaymentQuestion(IDS.feesAccount, IDS.fee);
        const request: TestRequest = http.expectOne(candidate => candidate.url === url);
        expect(request.request.params.toString()).toBe(`accountId=${IDS.feesAccount}&transactionId=${IDS.fee}`);
        request.flush(toJson(VAT_PAYMENT_QUESTION));
        await expect(question).resolves.toEqual(VAT_PAYMENT_QUESTION);

        const missing: Promise<VatPaymentQuestionModel | undefined> = service.findVatPaymentQuestion(IDS.feesAccount, IDS.fee);
        http.expectOne(candidate => candidate.url === url).flush('', { status: 404, statusText: 'Not Found' });
        await expect(missing).resolves.toBeUndefined();

        // anything else is a failure, not an answer
        const failed: Promise<VatPaymentQuestionModel | undefined> = service.findVatPaymentQuestion(IDS.feesAccount, IDS.fee);
        http.expectOne(candidate => candidate.url === url).flush('', { status: 500, statusText: 'Internal Server Error' });
        await expect(failed).rejects.toMatchObject({ status: 500 });
    });

    test('names the targets of matches as it finds them, each by its own route and each target once', async () => {
        const [service, http] = setup();
        const capital: BankMatchModel = { ...PARTIAL_MATCH, id: 'm-capital', targetType: BankMatchTargetType.ACCOUNT, targetId: IDS.capitalAccount };
        const capitalAgain: BankMatchModel = { ...capital, id: 'm-capital-2' };
        const closed: BankMatchModel = { ...capital, id: 'm-closed', targetId: IDS.closedAccount };
        const [capitalAccount, , closedAccount] = BOOKKEEPING_ACCOUNTS;

        const names: Promise<Map<string, string>> = service.resolveTargetNames([SHORT_MATCH, RENT_REVERSAL, RENT_MATCH, capital, capitalAgain, closed]);
        http.expectOne({ method: 'GET', url: `${INVOICING_BASE_URL}/invoices/${IDS.invoice6}` }).flush(toJson(INVOICES[2] ?? {}));
        // the match of the rent and its reversal share their expense, the two matches of the capital their account
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/expenses/${IDS.rentExpense}` }).flush(toJson(RENT_EXPENSE));
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/accounts/${IDS.capitalAccount}` }).flush(toJson(capitalAccount ?? {}));
        // a closed account is named as well
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/accounts/${IDS.closedAccount}` }).flush(toJson(closedAccount ?? {}));

        await expect(names).resolves.toEqual(new Map([
            [IDS.invoice6, '2026-0006 Example Ltd.'],
            [IDS.rentExpense, 'R-2026-11 Property management Miller'],
            [IDS.capitalAccount, '0800 Subscribed capital'],
            [IDS.closedAccount, '1590 Clearing account']
        ]));
        http.verify();
    });

    test('names the targets that answer, and leaves out one the api has no more', async () => {
        const [service, http] = setup();

        const names: Promise<Map<string, string>> = service.resolveTargetNames([SHORT_MATCH, RENT_MATCH]);
        http.expectOne({ method: 'GET', url: `${INVOICING_BASE_URL}/invoices/${IDS.invoice6}` }).flush(toJson(INVOICES[2] ?? {}));
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/expenses/${IDS.rentExpense}` })
            .flush({ status: 404, name: 'NotFoundError', message: 'Not found', paragraphs: ['Not found'] }, { status: 404, statusText: 'Not Found' });

        await expect(names).resolves.toEqual(new Map([[IDS.invoice6, '2026-0006 Example Ltd.']]));
    });

    test('says what is missing without a url', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const service: BankService = TestBed.inject(BankService);

        await expect(service.resolveAccounts()).rejects.toThrow('provideBankConfig({ baseUrl })');
        await expect(service.findTargets(BankMatchTargetType.INVOICE, '')).rejects.toThrow('provideBankConfig({ invoicingUrl })');
        await expect(service.resolveTargetNames([RENT_MATCH])).rejects.toThrow('provideBankConfig({ bookkeepingUrl })');
    });
});