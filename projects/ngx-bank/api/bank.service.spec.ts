import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { describe, expect, test } from 'vitest';
import { BankMatchModel, BankMatchTargetType, BankStatementImportModel, BankTransactionDetailsModel, BankTransactionStatus, BankTransactionSuggestionModel, PaginationResult } from 'zibri-contract';

import { APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BANK_URLS, BOOKKEEPING_ACCOUNTS, BOOKKEEPING_BASE_URL, IDS, IMPORT_RESULT, INVOICES, INVOICING_BASE_URL, OPEN_INVOICES, PARTIAL_MATCH, RENT_EXPENSE, RENT_MATCH, RENT_REVERSAL, SHORT_MATCH, toJson, TRANSACTION_DETAILS, TRANSACTION_SUGGESTIONS } from '../fixtures/bank.fixtures';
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
        const invoiceSearch: TestRequest = http.expectOne(({ url }) => url === `${INVOICING_BASE_URL}/invoices`);
        expect(invoiceSearch.request.params.toString()).toBe('page=1&limit=20&search=2026&issued=true&open=true&type=INVOICE');
        invoiceSearch.flush(toJson({ items: OPEN_INVOICES, totalAmount: OPEN_INVOICES.length }));
        await expect(invoices).resolves.toEqual([
            { id: IDS.invoice7, label: '2026-0007 Example Ltd.' },
            { id: IDS.invoice5, label: '2026-0005 Sample Corp' }
        ]);

        // the first ones without a search
        const expenses: Promise<BankMatchTargetOption[]> = service.findTargets(BankMatchTargetType.EXPENSE, '');
        const expenseSearch: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/expenses`);
        expect(expenseSearch.request.params.toString()).toBe('page=1&limit=20');
        expenseSearch.flush(toJson({ items: [RENT_EXPENSE], totalAmount: 1 }));
        await expect(expenses).resolves.toEqual([{ id: IDS.rentExpense, label: 'R-2026-11 Property management Miller' }]);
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