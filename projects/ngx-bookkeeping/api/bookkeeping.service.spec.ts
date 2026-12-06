import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HttpTestingUtilities } from 'testing/http';
import { describe, expect, test } from 'vitest';
import { BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementType, ExpenseDataModel, ExpenseModel, FiscalYearModel, JournalEntryDetailsModel, JournalEntryPageModel, PaginationResult } from 'zibri-contract';

import { ACCOUNT_IDS, ACCOUNTS, BALANCE_SHEET_2026, BOOKKEEPING_BASE_URL, CORRECTION_EXPENSE, DRAFT_EXPENSE, ENTRY_IDS, ENTRY_PAGE_2026, EXPENSE_IDS, EXPENSE_PAGE, FISCAL_YEAR_IDS, FISCAL_YEARS, INVOICE_REVERSAL, STATEMENT_FORMS_2026, toJson } from '../fixtures/bookkeeping.fixtures';
import { provideBookkeepingConfig } from './bookkeeping-config.provider';
import { BookkeepingFile } from './bookkeeping-file.model';
import { BookkeepingService } from './bookkeeping.service';

function setup(): [BookkeepingService, HttpTestingController] {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    return [TestBed.inject(BookkeepingService), TestBed.inject(HttpTestingController)];
}

// what the form sends of an expense.
function getData(expense: ExpenseModel): ExpenseDataModel {
    const { supplier, documentNumber, documentDate, dueDate, totals, currency, accountId, receiptId } = expense;
    return { supplier, documentNumber, documentDate, dueDate, totals, currency, accountId, receiptId };
}

describe('BookkeepingService', () => {
    test('loads the fiscal years and the accounts, and answers their dates as Date', async () => {
        const [service, http] = setup();

        const fiscalYears: Promise<FiscalYearModel[]> = service.resolveFiscalYears();
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` }).flush(toJson(FISCAL_YEARS));
        await expect(fiscalYears).resolves.toEqual(FISCAL_YEARS);

        const accounts: Promise<unknown> = service.resolveAccounts();
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/accounts` }).flush(toJson(ACCOUNTS));
        await expect(accounts).resolves.toEqual(ACCOUNTS);
        http.verify();
    });

    test('loads a page of the entries, with the days of the query in ISO format and the filters left out sent not at all', async () => {
        const [service, http] = setup();

        const page: Promise<JournalEntryPageModel> = service.resolveEntries({
            page: 2,
            limit: 20,
            from: new Date('2026-03-01T00:00:00.000Z'),
            until: new Date('2026-03-31T00:00:00.000Z'),
            accountId: ACCOUNT_IDS.receivables
        });
        const request: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/entries`);
        expect(request.request.params.toString()).toBe(`page=2&limit=20&from=2026-03-01&until=2026-03-31&accountId=${ACCOUNT_IDS.receivables}`);
        request.flush(toJson(ENTRY_PAGE_2026));

        await expect(page).resolves.toEqual(ENTRY_PAGE_2026);
    });

    test('loads the forms of the statements of a fiscal year below it', async () => {
        const [service, http] = setup();

        const forms: Promise<BookkeepingStatementFormChoicesModel> = service.resolveStatementFormChoices(FISCAL_YEAR_IDS.year2026);
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms` })
            .flush(toJson(STATEMENT_FORMS_2026));

        await expect(forms).resolves.toEqual(STATEMENT_FORMS_2026);
    });

    test('loads a statement in a form, and leaves the form out for the one of the fiscal year', async () => {
        const [service, http] = setup();

        const statement: Promise<BookkeepingStatementModel> = service.resolveStatement(
            BookkeepingStatementType.BALANCE_SHEET,
            FISCAL_YEAR_IDS.year2026,
            'hgb.balance-sheet.micro'
        );
        const request: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/reports/balance-sheet`);
        expect(request.request.params.toString()).toBe(`fiscalYearId=${FISCAL_YEAR_IDS.year2026}&form=hgb.balance-sheet.micro`);
        request.flush(toJson(BALANCE_SHEET_2026));
        await expect(statement).resolves.toEqual(BALANCE_SHEET_2026);

        void service.resolveStatement(BookkeepingStatementType.INCOME_STATEMENT, FISCAL_YEAR_IDS.year2026, undefined);
        const incomeStatement: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/reports/income-statement`);
        expect(incomeStatement.request.params.toString()).toBe(`fiscalYearId=${FISCAL_YEAR_IDS.year2026}`);
    });

    test('reverses an entry with a POST below it, and keeps it as the last posting', async () => {
        const [service, http] = setup();
        expect(service.lastPosting()).toBeUndefined();

        const reversal: Promise<JournalEntryDetailsModel> = service.reverseEntry(ENTRY_IDS.invoice, {
            postingDate: new Date('2026-03-12T00:00:00.000Z'),
            text: 'Wrong customer'
        });
        const request: TestRequest = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/reversal` });
        // the api takes a day as its midnight UTC
        expect(toJson(request.request.body)).toEqual({ postingDate: '2026-03-12T00:00:00.000Z', text: 'Wrong customer' });
        request.flush(toJson(INVOICE_REVERSAL));

        await expect(reversal).resolves.toEqual(INVOICE_REVERSAL);
        expect(service.lastPosting()).toEqual(INVOICE_REVERSAL);
    });

    test('loads a page of the expenses, with the search only when there is one, and answers their dates as Date', async () => {
        const [service, http] = setup();

        const searched: Promise<PaginationResult<ExpenseModel>> = service.resolveExpenses({ page: 2, limit: 20, search: 'SS-118' });
        const request: TestRequest = http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/expenses?page=2&limit=20&search=SS-118` });
        request.flush(toJson(EXPENSE_PAGE));
        await expect(searched).resolves.toEqual(EXPENSE_PAGE);

        void service.resolveExpenses({ page: 1, limit: 20 });
        expect(http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/expenses`).request.params.toString()).toBe('page=1&limit=20');
    });

    test('enters, changes and deletes a draft at the paths of the expenses, with its days as their midnight UTC', async () => {
        const [service, http] = setup();
        const data: ExpenseDataModel = getData(DRAFT_EXPENSE);

        const created: Promise<ExpenseModel> = service.createExpense(data);
        const creation: TestRequest = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses` });
        expect(toJson(creation.request.body)).toEqual(expect.objectContaining({ documentDate: '2026-04-01T00:00:00.000Z' }));
        creation.flush(toJson(DRAFT_EXPENSE));
        await expect(created).resolves.toEqual(DRAFT_EXPENSE);

        const updated: Promise<ExpenseModel> = service.updateExpense(EXPENSE_IDS.draft, data);
        const update: TestRequest = http.expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` });
        expect(update.request.body).toEqual(data);
        update.flush(toJson(DRAFT_EXPENSE));
        await expect(updated).resolves.toEqual(DRAFT_EXPENSE);

        const deleted: Promise<void> = service.deleteExpense(EXPENSE_IDS.draft);
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` }));
        await expect(deleted).resolves.toBeUndefined();
        // a draft posts nothing
        expect(service.lastPosting()).toBeUndefined();
    });

    test('records a draft and corrects a recorded expense below it, and keeps each as the last posting', async () => {
        const [service, http] = setup();

        const recorded: Promise<ExpenseModel> = service.recordExpense(EXPENSE_IDS.draft);
        const recording: TestRequest = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}/recording` });
        const recordedDraft: ExpenseModel = { ...DRAFT_EXPENSE, recordedAt: new Date('2026-04-02T10:00:00.000Z'), postedEntryId: ENTRY_IDS.rent };
        recording.flush(toJson(recordedDraft));
        await expect(recorded).resolves.toEqual(recordedDraft);
        expect(service.lastPosting()).toEqual(recordedDraft);

        const corrected: Promise<ExpenseModel> = service.correctExpense(EXPENSE_IDS.corrected, getData(CORRECTION_EXPENSE));
        http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.corrected}/correction` })
            .flush(toJson(CORRECTION_EXPENSE));
        await expect(corrected).resolves.toEqual(CORRECTION_EXPENSE);
        expect(service.lastPosting()).toEqual(CORRECTION_EXPENSE);
    });

    test('uploads a receipt as the file of a multipart body, and loads its file below it', () => {
        const [service, http] = setup();
        const file: File = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });

        void service.createReceipt(file);
        const body: unknown = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expense-receipts` }).request.body;
        expect(body instanceof FormData ? body.get('file') : undefined).toEqual(file);

        expect(service.getReceiptFileUrl(EXPENSE_IDS.receipt)).toBe(`${BOOKKEEPING_BASE_URL}/expense-receipts/${EXPENSE_IDS.receipt}/file`);
    });

    test('loads a pdf as a file with the name the api gives it, or the name of the report without one', async () => {
        const [service, http] = setup();

        const named: Promise<BookkeepingFile> = service.resolveTrialBalancePdf(FISCAL_YEAR_IDS.year2026, undefined);
        http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/reports/trial-balance.pdf`).flush(new Blob(['%PDF']), {
            headers: new HttpHeaders({ 'content-disposition': 'attachment; filename="trial-balance-2026-01-01-2026-12-31.pdf"' })
        });
        expect((await named).name).toBe('trial-balance-2026-01-01-2026-12-31.pdf');

        const unnamed: Promise<BookkeepingFile> = service.resolveExport(FISCAL_YEAR_IDS.year2026, { documents: false });
        const request: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/export`);
        expect(request.request.params.toString()).toBe('documents=false');
        request.flush(new Blob(['PK']));
        expect((await unnamed).name).toBe('export.zip');
    });

    test('says what is missing without the baseUrl', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });

        await expect(TestBed.inject(BookkeepingService).resolveSettings()).rejects.toThrow('provideBookkeepingConfig({ baseUrl })');
    });
});