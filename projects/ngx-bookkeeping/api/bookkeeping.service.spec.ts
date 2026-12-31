import { HttpErrorResponse, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HttpTestingUtilities } from 'testing/http';
import { describe, expect, test } from 'vitest';
import { BookkeepingClosingResultAccountModel, BookkeepingObligationModel, BookkeepingFiscalYearProposalInputModel, BookkeepingFiscalYearProposalModel, BookkeepingFiscalYearRequirementsModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingSettingsModel, BookkeepingStatementType, BookkeepingVatMethodModel, ExchangeRateModel, ExpenseDataModel, ExpenseModel, FiscalYearModel, FixedAssetDetailsModel, FixedAssetInputModel, InputTaxObjectDetailsModel, InputTaxObjectInputModel, InputTaxObjectModel, InputTaxObjectProposalModel, InvoiceModel, JournalEntryDetailsModel, JournalEntryPageModel, PaginationResult, PostingRuleSetModel, VatInvoiceCorrectionInputModel, VatInvoiceCorrectionPreviewModel, VatInvoiceKindsModel, VatInvoiceSaleQuestionModel, VatMethod, VatMethodOfferModel, VatMethodPreviewModel, VatNumberCheckDetailsModel, VatNumberCheckRequestModel, VatPaymentAccountsModel, VatPurchaseAccountDetailsModel, VatPurchaseQuestionModel, VatReplacementModel, VatSaleNumberModel, VatSaleQuestionModel } from 'zibri-contract';

import { ACCOUNT_IDS, ACCOUNTS, BALANCE_SHEET_2026, BOOKKEEPING_BASE_URL, CORRECTED_INVOICE, CORRECTION_EXPENSE, DRAFT_EXPENSE, DUE_VAT_OFFERS, ENTRY_IDS, ENTRY_PAGE_2026, EXPENSE_IDS, EXPENSE_PAGE, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, FISCAL_YEAR_PROPOSAL_2027, FISCAL_YEAR_REQUIREMENTS_2026, FISCAL_YEARS, FIXED_ASSET_IDS, INPUT_TAX_OBJECTS, INVOICE_CORRECTION_PREVIEW, INVOICE_REVERSAL, LAPTOP_ASSET, MACHINE_ASSET, MACHINE_INPUT_TAX_PROPOSAL, POSTING_RULE_SET_2026, POSTING_RULES, RECORDED_EXPENSE, REPLACING_INVOICE_ID, STATEMENT_FORMS_2026, SUPPLIER_ID, toJson, VAN_INPUT_TAX, VAT_COUNTRY_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION, VAT_INVOICE_KINDS, VAT_INVOICE_SALE_QUESTION, VAT_METHOD_PREVIEW, VAT_NUMBER_CHECK, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_REPLACEMENT, VAT_SALE_NUMBER, VAT_SALE_QUESTION, VAT_SETTINGS, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from '../fixtures/bookkeeping.fixtures';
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
    const { supplier, documentNumber, documentDate, dueDate, performanceStart, performanceEnd, totals, currency, accountId, receiptId } = expense;
    return { supplier, documentNumber, documentDate, dueDate, performanceStart, performanceEnd, totals, currency, accountId, receiptId };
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

    test('loads the accounts once for every call while a load runs, like the lines of an entry, and again afterwards', async () => {
        const [service, http] = setup();

        const lines: Promise<unknown[]> = Promise.all([service.resolveAccounts(), service.resolveAccounts()]);
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/accounts` }).flush(toJson(ACCOUNTS));
        await expect(lines).resolves.toEqual([ACCOUNTS, ACCOUNTS]);

        const later: Promise<unknown> = service.resolveAccounts();
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/accounts` }).flush(toJson(ACCOUNTS));
        await expect(later).resolves.toEqual(ACCOUNTS);
        http.verify();
    });

    test('loads a page of the entries, with the days of the query in ISO format and the filters left out sent not at all', async () => {
        const [service, http] = setup();

        const page: Promise<JournalEntryPageModel> = service.resolveEntries({
            page: 2,
            limit: 20,
            from: new Date('2026-03-01T00:00:00.000Z'),
            until: new Date('2026-03-31T00:00:00.000Z'),
            accountId: ACCOUNT_IDS.receivables,
            order: 'DESC'
        });
        const request: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/entries`);
        expect(request.request.params.toString()).toBe(`page=2&limit=20&from=2026-03-01&until=2026-03-31&accountId=${ACCOUNT_IDS.receivables}&order=DESC`);
        request.flush(toJson(ENTRY_PAGE_2026));

        await expect(page).resolves.toEqual(ENTRY_PAGE_2026);
    });

    test('loads an entry by its id', async () => {
        const [service, http] = setup();

        const entry: Promise<JournalEntryDetailsModel> = service.resolveEntry(ENTRY_PAGE_2026.items[0].entry.id);
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_PAGE_2026.items[0].entry.id}` })
            .flush(toJson(ENTRY_PAGE_2026.items[0]));

        await expect(entry).resolves.toEqual(ENTRY_PAGE_2026.items[0]);
    });

    test('loads the forms of the statements of a fiscal year below it', async () => {
        const [service, http] = setup();

        const forms: Promise<BookkeepingStatementFormChoicesModel> = service.resolveStatementFormChoices(FISCAL_YEAR_IDS.year2026);
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms` })
            .flush(toJson(STATEMENT_FORMS_2026));

        await expect(forms).resolves.toEqual(STATEMENT_FORMS_2026);
    });

    test('posts what was entered of the fiscal year to add next below the fiscal years, for what the api proposes', async () => {
        const [service, http] = setup();
        const input: BookkeepingFiscalYearProposalInputModel = { end: new Date('2027-12-31T00:00:00.000Z'), additionalConformances: ['ustg-small-business'] };

        const proposal: Promise<BookkeepingFiscalYearProposalModel> = service.resolveFiscalYearProposal(input);
        const request: TestRequest = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/proposal` });
        expect(request.request.body).toEqual(input);
        request.flush(toJson(FISCAL_YEAR_PROPOSAL_2027));

        await expect(proposal).resolves.toEqual(FISCAL_YEAR_PROPOSAL_2027);
    });

    test('asks for the obligations an open fiscal year will have with expected', async () => {
        const [service, http] = setup();

        const obligations: Promise<BookkeepingObligationModel[]> = service.resolveObligations(FISCAL_YEAR_IDS.year2026, true);
        const request: TestRequest = http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations`);
        expect(request.request.params.get('expected')).toBe('true');
        request.flush([]);

        await expect(obligations).resolves.toEqual([]);
    });

    test('loads the result account the api proposes for closing a fiscal year below it', async () => {
        const [service, http] = setup();

        const proposed: Promise<BookkeepingClosingResultAccountModel> = service.resolveClosingResultAccount(FISCAL_YEAR_IDS.year2026);
        http.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing-result-account` })
            .flush({ resultAccountId: ACCOUNT_IDS.carriedForward });

        await expect(proposed).resolves.toEqual({ resultAccountId: ACCOUNT_IDS.carriedForward });
    });

    test('posts below a fiscal year for what the api requires of it and what applies to it', async () => {
        const [service, http] = setup();

        const requirements: Promise<BookkeepingFiscalYearRequirementsModel> = service.resolveFiscalYearRequirements(FISCAL_YEAR_IDS.year2026);
        const request: TestRequest = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements` });
        expect(request.request.body).toEqual({});
        request.flush(toJson(FISCAL_YEAR_REQUIREMENTS_2026));

        await expect(requirements).resolves.toEqual(FISCAL_YEAR_REQUIREMENTS_2026);
    });

    test('finds the accounts of the VAT the company owes itself, and none in books without such rules', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/vat-purchase-accounts`;

        const found: Promise<VatPurchaseAccountDetailsModel[]> = service.findVatPurchaseAccounts();
        http.expectOne({ method: 'GET', url }).flush(toJson(VAT_PURCHASE_ACCOUNTS));
        await expect(found).resolves.toEqual(VAT_PURCHASE_ACCOUNTS);

        const missing: Promise<VatPurchaseAccountDetailsModel[]> = service.findVatPurchaseAccounts();
        http.expectOne({ method: 'GET', url }).flush('', { status: 404, statusText: 'Not Found' });
        await expect(missing).resolves.toEqual([]);

        const failed: Promise<VatPurchaseAccountDetailsModel[]> = service.findVatPurchaseAccounts();
        http.expectOne({ method: 'GET', url }).flush('', { status: 500, statusText: 'Server Error' });
        await expect(failed).rejects.toMatchObject({ status: 500 });
    });

    test('finds the accounts by which the VAT of something bought is asked for, and none in books without such rules', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/vat-payment-accounts`;

        const found: Promise<VatPaymentAccountsModel> = service.findVatPaymentAccounts();
        http.expectOne({ method: 'GET', url }).flush(toJson(VAT_PAYMENT_ACCOUNTS));
        await expect(found).resolves.toEqual(VAT_PAYMENT_ACCOUNTS);

        const missing: Promise<VatPaymentAccountsModel> = service.findVatPaymentAccounts();
        http.expectOne({ method: 'GET', url }).flush('', { status: 404, statusText: 'Not Found' });
        await expect(missing).resolves.toEqual({ questions: [], paidFromAccountIds: [], costAccountIds: [] });
    });

    test('starts the annual statement of a fiscal year with a POST below it, and answers when as Date', async () => {
        const [service, http] = setup();
        const startedAt: Date = new Date('2026-12-08T09:00:00.000Z');

        const started: Promise<FiscalYearModel> = service.startAnnualStatement(FISCAL_YEAR_IDS.year2026);
        http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/annual-statement` })
            .flush(toJson({ ...FISCAL_YEAR_2026, annualStatementStartedAt: startedAt }));

        await expect(started).resolves.toEqual({ ...FISCAL_YEAR_2026, annualStatementStartedAt: startedAt });
    });

    test('finds, adds and replaces the posting rule sets of a fiscal year, and answers their days as Date', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/posting-rule-sets`;

        const found: Promise<PostingRuleSetModel[]> = service.findPostingRuleSets(FISCAL_YEAR_IDS.year2026);
        const findRequest: TestRequest = http.expectOne(request => request.method === 'GET' && request.url === url);
        expect(findRequest.request.params.get('fiscalYearId')).toBe(FISCAL_YEAR_IDS.year2026);
        findRequest.flush(toJson([POSTING_RULE_SET_2026]));
        await expect(found).resolves.toEqual([POSTING_RULE_SET_2026]);

        const created: Promise<PostingRuleSetModel> = service.createPostingRuleSet({ fiscalYearId: FISCAL_YEAR_IDS.year2026, rules: POSTING_RULES });
        const createRequest: TestRequest = http.expectOne({ method: 'POST', url });
        expect(createRequest.request.body).toEqual({ fiscalYearId: FISCAL_YEAR_IDS.year2026, rules: POSTING_RULES });
        createRequest.flush(toJson(POSTING_RULE_SET_2026));
        await expect(created).resolves.toEqual(POSTING_RULE_SET_2026);

        const updated: Promise<PostingRuleSetModel> = service.updatePostingRuleSet(POSTING_RULE_SET_2026.id, POSTING_RULES);
        const updateRequest: TestRequest = http.expectOne({ method: 'PUT', url: `${url}/${POSTING_RULE_SET_2026.id}` });
        expect(updateRequest.request.body).toEqual(POSTING_RULES);
        updateRequest.flush(toJson(POSTING_RULE_SET_2026));
        await expect(updated).resolves.toEqual(POSTING_RULE_SET_2026);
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

        void service.resolveExpenses({ page: 1, limit: 20, search: 'SS', supplierId: SUPPLIER_ID });
        expect(http.expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/expenses`).request.params.toString())
            .toBe(`page=1&limit=20&search=SS&supplierId=${SUPPLIER_ID}`);
    });

    test('assigns an expense to a supplier of the app below it, and to none with null', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.recorded}/supplier`;
        const assigned: ExpenseModel = { ...RECORDED_EXPENSE, supplierId: SUPPLIER_ID };

        const assigning: Promise<ExpenseModel> = service.assignExpenseSupplier(EXPENSE_IDS.recorded, SUPPLIER_ID);
        const assignment: TestRequest = http.expectOne({ method: 'PUT', url });
        expect(assignment.request.body).toEqual({ supplierId: SUPPLIER_ID });
        assignment.flush(toJson(assigned));
        await expect(assigning).resolves.toEqual(assigned);

        // eslint-disable-next-line unicorn/no-null -- the api takes null for an expense of no supplier
        const none: null = null;
        void service.assignExpenseSupplier(EXPENSE_IDS.recorded, none);
        expect(http.expectOne({ method: 'PUT', url }).request.body).toEqual({ supplierId: none });
        // changes nothing that was posted
        expect(service.lastPosting()).toBeUndefined();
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

    test('records, corrects and disposes of a fixed asset, and keeps each as the last posting', async () => {
        const [service, http] = setup();
        const { name, accountId, acquisitionDate, cost, usefulLifeMonths, expenseId } = LAPTOP_ASSET;
        const input: FixedAssetInputModel = { name, accountId, acquisitionDate, cost, usefulLifeMonths, expenseId };
        const url: string = `${BOOKKEEPING_BASE_URL}/fixed-assets`;

        const created: Promise<FixedAssetDetailsModel> = service.createFixedAsset(input);
        http.expectOne({ method: 'POST', url }).flush(toJson(LAPTOP_ASSET));
        await expect(created).resolves.toEqual(LAPTOP_ASSET);
        expect(service.lastPosting()).toEqual(LAPTOP_ASSET);

        const correction: FixedAssetDetailsModel = { ...LAPTOP_ASSET, id: FIXED_ASSET_IDS.desk, cost: '1400', correctsAssetId: LAPTOP_ASSET.id };
        const corrected: Promise<FixedAssetDetailsModel> = service.correctFixedAsset(LAPTOP_ASSET.id, { ...input, cost: '1400' });
        http.expectOne({ method: 'POST', url: `${url}/${LAPTOP_ASSET.id}/correction` }).flush(toJson(correction));
        await expect(corrected).resolves.toEqual(correction);
        expect(service.lastPosting()).toEqual(correction);

        const disposalDate: Date = new Date('2026-06-30T00:00:00.000Z');
        const disposed: Promise<FixedAssetDetailsModel> = service.disposeFixedAsset(correction.id, { date: disposalDate });
        http.expectOne({ method: 'POST', url: `${url}/${correction.id}/disposal` }).flush(toJson({ ...correction, disposalDate }));
        await expect(disposed).resolves.toEqual({ ...correction, disposalDate });
        expect(service.lastPosting()).toEqual({ ...correction, disposalDate });

        const undone: Promise<FixedAssetDetailsModel> = service.cancelFixedAssetDisposal(correction.id);
        http.expectOne({ method: 'POST', url: `${url}/${correction.id}/disposal/cancellation` }).flush(toJson(correction));
        await expect(undone).resolves.toEqual(correction);
        expect(service.lastPosting()).toEqual(correction);
        http.verify();
    });

    test('previews the VAT method without a posting, and chooses it as one', async () => {
        const [service, http] = setup();
        const method: BookkeepingVatMethodModel = { method: VatMethod.INVOICED, validFrom: new Date('2026-01-01T00:00:00.000Z') };

        const preview: Promise<VatMethodPreviewModel> = service.resolveVatMethodPreview(method);
        http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/settings/vat-method-preview` }).flush(toJson(VAT_METHOD_PREVIEW));
        await expect(preview).resolves.toEqual(VAT_METHOD_PREVIEW);
        expect(service.lastPosting()).toBeUndefined();

        const settings: Promise<BookkeepingSettingsModel> = service.updateVatMethod(method);
        const request: TestRequest = http.expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/settings` });
        expect(request.request.body).toEqual({ vatMethod: method });
        request.flush(toJson(VAT_SETTINGS));
        await expect(settings).resolves.toEqual(VAT_SETTINGS);
        expect(service.lastPosting()).toEqual(VAT_SETTINGS);
        http.verify();
    });

    test('asks what an amount is by its day and its VAT rate, and by the country once it is known', async () => {
        const [service, http] = setup();
        const day: Date = new Date('2026-04-10T00:00:00.000Z');
        const url: string = `${BOOKKEEPING_BASE_URL}/vat-purchase-question`;

        const first: Promise<VatPurchaseQuestionModel> = service.resolveVatPurchaseQuestion(day, undefined);
        http.expectOne(`${url}?day=2026-04-10`).flush(VAT_COUNTRY_QUESTION);
        await expect(first).resolves.toEqual(VAT_COUNTRY_QUESTION);

        const second: Promise<VatPurchaseQuestionModel> = service.resolveVatPurchaseQuestion(day, 'IE');
        http.expectOne(`${url}?day=2026-04-10&countryId=IE`).flush(VAT_EU_QUESTION);
        await expect(second).resolves.toEqual(VAT_EU_QUESTION);

        const taxed: Promise<VatPurchaseQuestionModel> = service.resolveVatPurchaseQuestion(day, 'IE', 5.5);
        http.expectOne(`${url}?day=2026-04-10&countryId=IE&rate=5.5`).flush(VAT_EU_TAXED_QUESTION);
        await expect(taxed).resolves.toEqual(VAT_EU_TAXED_QUESTION);
        expect(service.lastPosting()).toBeUndefined();
        http.verify();
    });

    test('asks what a currency is worth on a day, also one no rate is published of', async () => {
        const [service, http] = setup();
        const day: Date = new Date('2026-04-12T00:00:00.000Z');
        const url: string = `${BOOKKEEPING_BASE_URL}/exchange-rate`;

        const published: Promise<ExchangeRateModel> = service.resolveExchangeRate('USD', day);
        http.expectOne(`${url}?currency=USD&day=2026-04-12`).flush({ rate: '1.1698', ratedOn: '2026-04-10T00:00:00.000Z' });
        await expect(published).resolves.toEqual({ rate: '1.1698', ratedOn: new Date('2026-04-10T00:00:00.000Z') });

        const unpublished: Promise<ExchangeRateModel> = service.resolveExchangeRate('MVR', day);
        /* eslint-disable unicorn/no-null -- the api answers null without a rate */
        http.expectOne(`${url}?currency=MVR&day=2026-04-12`).flush({ rate: null, ratedOn: null });
        await expect(unpublished).resolves.toEqual({ rate: null, ratedOn: null });
        /* eslint-enable unicorn/no-null */
        http.verify();
    });

    test('answers the days of the rates an expense was posted at as dates', async () => {
        const [service, http] = setup();
        const converted: ExpenseModel = {
            ...RECORDED_EXPENSE,
            currency: 'USD',
            exchange: {
                rate: '1.15',
                ratedOn: new Date('2026-03-18T00:00:00.000Z'),
                vatRates: [{ month: new Date('2026-03-01T00:00:00.000Z'), rate: '1.1455', isLater: false }],
                isVatOpen: false
            }
        };

        const loaded: Promise<ExpenseModel> = service.resolveExpense(EXPENSE_IDS.recorded);
        http.expectOne(`${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.recorded}`).flush(toJson(converted));
        await expect(loaded).resolves.toEqual(converted);
        http.verify();
    });

    test('answers the open questions about the VAT, each of which is a posting', async () => {
        const [service, http] = setup();
        const receivedOn: Date = new Date('2026-04-01T00:00:00.000Z');
        const received: ExpenseModel = { ...RECORDED_EXPENSE, receivedOn };

        const completed: Promise<ExpenseModel> = service.answerExpenseVat(EXPENSE_IDS.recorded, { receivedOn });
        http.expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.recorded}/vat-answer` }).flush(toJson(received));
        await expect(completed).resolves.toEqual(received);
        expect(service.lastPosting()).toEqual(received);

        const replaced: Promise<VatReplacementModel> = service.answerVatReplacement(REPLACING_INVOICE_ID, { replacedInvoiceNumbers: [] });
        http.expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/invoices/${REPLACING_INVOICE_ID}/vat-replacement` })
            .flush(toJson(VAT_REPLACEMENT));
        const replacement: VatReplacementModel = await replaced;
        expect(replacement.confirmedAt).toEqual(VAT_REPLACEMENT.confirmedAt);
        expect(service.lastPosting()).toBe(replacement);

        const invoice: string = `${BOOKKEEPING_BASE_URL}/invoices/${VAT_INVOICE_KINDS.invoiceId}`;
        const asked: Promise<VatInvoiceSaleQuestionModel> = service.resolveVatSaleQuestion(VAT_INVOICE_KINDS.invoiceId);
        http.expectOne({ method: 'GET', url: `${invoice}/vat-sale-question` }).flush(toJson(VAT_INVOICE_SALE_QUESTION));
        await expect(asked).resolves.toEqual(VAT_INVOICE_SALE_QUESTION);
        const { kinds } = VAT_INVOICE_KINDS;
        const said: Promise<VatInvoiceKindsModel> = service.answerVatSale(VAT_INVOICE_KINDS.invoiceId, { kinds });
        const answer: TestRequest = http.expectOne({ method: 'PUT', url: `${invoice}/vat-sale-answer` });
        expect(answer.request.body).toEqual({ kinds });
        answer.flush(toJson(VAT_INVOICE_KINDS));
        await expect(said).resolves.toEqual(VAT_INVOICE_KINDS);
        expect(service.lastPosting()).toEqual(VAT_INVOICE_KINDS);

        const explained: Promise<VatNumberCheckDetailsModel> = service.explainVatNumber(VAT_NUMBER_CHECK.id, { explanation: 'Founded in March' });
        const explanation: TestRequest = http.expectOne({
            method: 'PUT',
            url: `${BOOKKEEPING_BASE_URL}/vat-number-checks/${VAT_NUMBER_CHECK.id}/explanation`
        });
        expect(explanation.request.body).toEqual({ explanation: 'Founded in March' });
        explanation.flush(toJson(VAT_NUMBER_CHECK));
        await expect(explained).resolves.toEqual(VAT_NUMBER_CHECK);
        expect(service.lastPosting()).toEqual(VAT_NUMBER_CHECK);
        http.verify();
    });

    test('says the VAT ID a customer told later, of an invoice and of an entry', async () => {
        const [service, http] = setup();
        const { saleId, vatNumber } = VAT_SALE_NUMBER;
        const answers: [path: string, say: () => Promise<VatSaleNumberModel>][] = [
            ['invoices', async () => await service.answerInvoiceVatNumber(saleId, { vatNumber })],
            ['entries', async () => await service.answerEntryVatNumber(saleId, { vatNumber })]
        ];
        for (const [path, say] of answers) {
            const said: Promise<VatSaleNumberModel> = say();
            const request: TestRequest = http.expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/${path}/${saleId}/vat-number` });
            expect(request.request.body).toEqual({ vatNumber });
            request.flush(toJson(VAT_SALE_NUMBER));
            const number: VatSaleNumberModel = await said;
            expect(number).toEqual(VAT_SALE_NUMBER);
            expect(service.lastPosting()).toBe(number);
        }
        http.verify();
    });

    test.each<[string, string, unknown[], (service: BookkeepingService) => Promise<unknown[]>]>([
        ['may be sold without VAT', 'vat-uncharged-kinds', VAT_UNCHARGED_KINDS, async service => await service.findVatUnchargedKinds()],
        ['a return states apart', 'vat-stated-kinds', VAT_STATED_KINDS, async service => await service.findVatStatedKinds()]
    ])('finds what %s, nothing for an api without the route', async (_, path, kinds, find) => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/${path}`;

        const found: Promise<unknown[]> = find(service);
        http.expectOne({ method: 'GET', url }).flush(toJson(kinds));
        await expect(found).resolves.toEqual(kinds);

        const none: Promise<unknown[]> = find(service);
        http.expectOne({ method: 'GET', url }).flush({}, { status: 404, statusText: 'Not Found' });
        await expect(none).resolves.toEqual([]);

        const failed: Promise<unknown[]> = find(service);
        http.expectOne({ method: 'GET', url }).flush({}, { status: 503, statusText: 'Service Unavailable' });
        await expect(failed).rejects.toBeInstanceOf(HttpErrorResponse);
        http.verify();
    });

    test('finds what to ask about an item of an invoice, nothing for an api without the route', async () => {
        const [service, http] = setup();
        const day: Date = new Date('2027-03-31T00:00:00.000Z');
        const url: string = `${BOOKKEEPING_BASE_URL}/vat-sale-question?day=2027-03-31&countryId=AT&isBusiness=`;

        const found: Promise<VatSaleQuestionModel | undefined> = service
            .findVatItemQuestion({ day, countryId: 'AT', isBusiness: true, vatNumber: 'ATU12345678' });
        http.expectOne({ method: 'GET', url: `${url}true&vatNumber=ATU12345678` }).flush(toJson(VAT_SALE_QUESTION));
        await expect(found).resolves.toEqual(VAT_SALE_QUESTION);

        const none: Promise<VatSaleQuestionModel | undefined> = service.findVatItemQuestion({ day, countryId: 'AT', isBusiness: false });
        http.expectOne({ method: 'GET', url: `${url}false` }).flush({}, { status: 404, statusText: 'Not Found' });
        await expect(none).resolves.toBeUndefined();
        http.verify();
    });

    test('has the VAT ID of a customer checked, which posts nothing', async () => {
        const [service, http] = setup();
        const request: VatNumberCheckRequestModel = { vatNumber: 'ATU12345678', name: 'Muster GmbH', street: null, postcode: null, city: 'Wien' };

        const checked: Promise<VatNumberCheckDetailsModel> = service.resolveVatNumberCheck(request);
        const sent: TestRequest = http.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/vat-number-checks` });
        expect(sent.request.body).toEqual(request);
        sent.flush(toJson(VAT_NUMBER_CHECK));

        await expect(checked).resolves.toEqual(VAT_NUMBER_CHECK);
        expect(service.lastPosting()).toBeUndefined();
        http.verify();
    });

    test('finds the changes of the VAT method, none for an api without the route', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/settings/vat-method-offers`;

        const offers: Promise<VatMethodOfferModel[]> = service.findVatMethodOffers();
        http.expectOne({ method: 'GET', url }).flush(toJson(DUE_VAT_OFFERS));
        await expect(offers).resolves.toEqual(DUE_VAT_OFFERS);

        const none: Promise<VatMethodOfferModel[]> = service.findVatMethodOffers();
        http.expectOne({ method: 'GET', url }).flush({}, { status: 404, statusText: 'Not Found' });
        await expect(none).resolves.toEqual([]);
        http.verify();
    });

    test('corrects the VAT of an invoice, and says what that states before', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/invoices/${REPLACING_INVOICE_ID}`;

        const preview: Promise<VatInvoiceCorrectionPreviewModel> = service
            .resolveVatInvoiceCorrectionPreview(REPLACING_INVOICE_ID, { isTotalKept: true });
        const asked: TestRequest = http.expectOne({ method: 'POST', url: `${url}/vat-correction-preview` });
        expect(asked.request.body).toEqual({ isTotalKept: true });
        asked.flush(toJson(INVOICE_CORRECTION_PREVIEW));
        await expect(preview).resolves.toEqual(INVOICE_CORRECTION_PREVIEW);
        expect(service.lastPosting()).toBeUndefined();

        const input: VatInvoiceCorrectionInputModel = { vats: INVOICE_CORRECTION_PREVIEW.items.map(({ vat }) => vat), isTotalKept: true };
        const corrected: Promise<InvoiceModel> = service.correctInvoiceVat(REPLACING_INVOICE_ID, input);
        const issued: TestRequest = http.expectOne({ method: 'POST', url: `${url}/vat-correction` });
        expect(issued.request.body).toEqual(input);
        issued.flush(toJson(CORRECTED_INVOICE));
        await expect(corrected).resolves.toEqual(CORRECTED_INVOICE);
        expect(service.lastPosting()).toEqual(CORRECTED_INVOICE);
        http.verify();
    });

    test('reads the list of the input tax to correct, and answers its days as Date', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/input-tax-objects`;

        const objects: Promise<InputTaxObjectDetailsModel[]> = service.findInputTaxObjects();
        http.expectOne({ method: 'GET', url }).flush(toJson(INPUT_TAX_OBJECTS));
        await expect(objects).resolves.toEqual(INPUT_TAX_OBJECTS);

        const none: Promise<InputTaxObjectDetailsModel[]> = service.findInputTaxObjects();
        http.expectOne({ method: 'GET', url }).flush({}, { status: 404, statusText: 'Not Found' });
        await expect(none).resolves.toEqual([]);

        const proposal: Promise<InputTaxObjectProposalModel> = service.resolveInputTaxObjectProposal({ fixedAssetId: MACHINE_ASSET.id });
        http.expectOne(`${url}/proposal?fixedAssetId=${MACHINE_ASSET.id}`).flush(toJson(MACHINE_INPUT_TAX_PROPOSAL));
        await expect(proposal).resolves.toEqual(MACHINE_INPUT_TAX_PROPOSAL);
        http.verify();
    });

    test('changes the list of the input tax to correct, each of which posts what is corrected', async () => {
        const [service, http] = setup();
        const url: string = `${BOOKKEEPING_BASE_URL}/input-tax-objects`;
        const { goneOn: _goneOn, correctedUntil: _correctedUntil, corrections: _corrections, ...van }: InputTaxObjectDetailsModel = VAN_INPUT_TAX;
        const input: InputTaxObjectInputModel = { name: van.name, kind: van.kind, tax: van.tax, deducted: van.deducted, leftOn: van.leftOn, end: van.end };

        const created: Promise<InputTaxObjectModel> = service.createInputTaxObject(input);
        const sent: TestRequest = http.expectOne({ method: 'POST', url });
        expect(sent.request.body).toEqual(input);
        sent.flush(toJson(van));
        await expect(created).resolves.toEqual(van);
        expect(service.lastPosting()).toEqual(van);

        const updated: Promise<InputTaxObjectModel> = service.updateInputTaxObject(van.id, input);
        http.expectOne({ method: 'PUT', url: `${url}/${van.id}` }).flush(toJson({ ...van, name: 'Old van' }));
        await expect(updated).resolves.toEqual({ ...van, name: 'Old van' });
        expect(service.lastPosting()).toEqual({ ...van, name: 'Old van' });

        const deleted: Promise<void> = service.deleteInputTaxObject(van.id);
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: `${url}/${van.id}` }));
        await deleted;
        expect(service.lastPosting()).toEqual({ id: van.id });
        http.verify();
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