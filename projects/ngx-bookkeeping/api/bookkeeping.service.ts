import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Service, Signal, signal, WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BookkeepingAccountModel, BookkeepingClosingProposalModel, BookkeepingExportOptionsModel, BookkeepingLedgerReportModel, BookkeepingSettingsModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementType, BookkeepingTrialBalanceModel, ExpenseDataModel, ExpenseModel, ExpenseQueryModel, ExpenseReceiptModel, FiscalYearChangeModel, FiscalYearClosingModel, FiscalYearClosingResultModel, FiscalYearModel, FiscalYearReopeningModel, FiscalYearReopeningResultModel, JournalEntryDetailsModel, JournalEntryPageModel, JournalEntryQueryModel, JournalEntryReversalModel, NewFiscalYearModel, NewJournalEntryModel, PaginationResult } from 'zibri-contract';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BOOKKEEPING_CONFIG } from './bookkeeping-config.provider';
import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';
import { BookkeepingFile } from './bookkeeping-file.model';
import { BookkeepingFileUtilities } from './bookkeeping-file.utilities';
import { BookkeepingJsonUtilities } from './bookkeeping-json.utilities';
import { BookkeepingPosting } from './bookkeeping-posting.type';

/**
 * The query of a request.
 */
type BookkeepingParams = Record<string, string>;

/**
 * Sends the requests of the bookkeeping routes at the baseUrl of provideBookkeepingConfig, like `GET /entries` for a
 * page of the journal, `POST /entries` to post an entry and `POST /fiscal-years/:id/closing` to close a fiscal year. It
 * answers the models of zibri-contract, with their dates as Date, and the pdfs and the export as files to save. It
 * needs HttpClient, from provideHttpClient.
 */
@Service()
export class BookkeepingService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly lastPostingSignal: WritableSignal<BookkeepingPosting | undefined> = signal(undefined);

    /**
     * The last entry this service posted, reversed or closed a fiscal year with, or the last expense it recorded or
     * corrected, which posts as well, undefined before the first. Read it in the params of a resource of the books,
     * which then loads again after every posting of the app, like the journal does.
     */
    readonly lastPosting: Signal<BookkeepingPosting | undefined> = this.lastPostingSignal.asReadonly();

    /**
     * Loads the settings of the books, whose currency the amounts are in.
     * @returns The settings. Rejects with a 404 for a tenant without books.
     */
    async resolveSettings(): Promise<BookkeepingSettingsModel> {
        const settings: BookkeepingSettingsModel = await firstValueFrom(
            this.http.get<BookkeepingSettingsModel>(this.resolveUrl(this.config.paths.settings))
        );
        return BookkeepingJsonUtilities.toSettings(settings);
    }

    /**
     * Loads the accounts of the books.
     * @returns Every account, by number.
     */
    async resolveAccounts(): Promise<BookkeepingAccountModel[]> {
        const accounts: BookkeepingAccountModel[] = await firstValueFrom(
            this.http.get<BookkeepingAccountModel[]>(this.resolveUrl(this.config.paths.accounts))
        );
        return accounts.map(account => BookkeepingJsonUtilities.toAccount(account));
    }

    /**
     * Loads the fiscal years of the books.
     * @returns Every fiscal year, the earliest first.
     */
    async resolveFiscalYears(): Promise<FiscalYearModel[]> {
        const fiscalYears: FiscalYearModel[] = await firstValueFrom(
            this.http.get<FiscalYearModel[]>(this.resolveUrl(this.config.paths.fiscalYears))
        );
        return fiscalYears.map(fiscalYear => BookkeepingJsonUtilities.toFiscalYear(fiscalYear));
    }

    /**
     * Adds a fiscal year. Rejects with the error of the request when the api refuses it, like for one that doesn't start
     * the day after the last.
     * @param fiscalYear - The fiscal year, with its days at midnight UTC.
     * @returns The fiscal year added.
     */
    async createFiscalYear(fiscalYear: NewFiscalYearModel): Promise<FiscalYearModel> {
        const created: FiscalYearModel = await firstValueFrom(
            this.http.post<FiscalYearModel>(this.resolveUrl(this.config.paths.fiscalYears), fiscalYear)
        );
        return BookkeepingJsonUtilities.toFiscalYear(created);
    }

    /**
     * Changes what an open fiscal year holds for its statements, like its average number of employees.
     * @param id - The id of the fiscal year.
     * @param change - What to change. A property left out stays as it is.
     * @returns The fiscal year changed.
     */
    async updateFiscalYear(id: string, change: FiscalYearChangeModel): Promise<FiscalYearModel> {
        const updated: FiscalYearModel = await firstValueFrom(
            this.http.patch<FiscalYearModel>(this.resolveUrl(this.config.paths.fiscalYears, id), change)
        );
        return BookkeepingJsonUtilities.toFiscalYear(updated);
    }

    /**
     * Loads the entries the conformances of a fiscal year propose to post before it is closed, like a legal reserve.
     * @param id - The id of the fiscal year.
     * @returns The proposals, each with the entry as postEntry takes it.
     */
    async resolveClosingProposals(id: string): Promise<BookkeepingClosingProposalModel[]> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.closingProposals);
        const proposals: BookkeepingClosingProposalModel[] = await firstValueFrom(this.http.get<BookkeepingClosingProposalModel[]>(url));
        return proposals.map(proposal => BookkeepingJsonUtilities.toClosingProposal(proposal));
    }

    /**
     * Closes a fiscal year: nothing is posted into it afterwards, and the next one opens with its balances. Rejects with
     * the error of the request when the api refuses it, like while a proposed entry isn't posted.
     * @param id - The id of the fiscal year.
     * @param closing - The equity account its result is carried into.
     * @returns Both fiscal years, and the entries closing it and opening the next.
     */
    async closeFiscalYear(id: string, closing: FiscalYearClosingModel): Promise<FiscalYearClosingResultModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.closing);
        const result: FiscalYearClosingResultModel = BookkeepingJsonUtilities.toClosingResult(
            await firstValueFrom(this.http.post<FiscalYearClosingResultModel>(url, closing))
        );
        const posted: JournalEntryDetailsModel | null = result.openingEntry ?? result.closingEntry;
        if (posted != undefined) {
            this.lastPostingSignal.set(posted);
        }
        return result;
    }

    /**
     * Reopens a closed fiscal year to correct its books: reverses the entry that closed it and the opening balances of
     * the next one, so it can be posted into and closed again. Nothing of the closing is deleted. The api asks for a
     * second factor, which the interceptor of the app's auth, like the one of @service-soft/ngx-auth, asks the user for.
     * Rejects with the error of the request when the api refuses it, like while the next fiscal year is closed.
     * @param id - The id of the fiscal year.
     * @param reopening - Why it is reopened, and whether to correct accounts already filed.
     * @returns Both fiscal years, and both reversals.
     */
    async reopenFiscalYear(id: string, reopening: FiscalYearReopeningModel): Promise<FiscalYearReopeningResultModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.reopening);
        const result: FiscalYearReopeningResultModel = BookkeepingJsonUtilities.toReopeningResult(
            await firstValueFrom(this.http.post<FiscalYearReopeningResultModel>(url, reopening))
        );
        const posted: JournalEntryDetailsModel | null = result.openingReversal ?? result.closingReversal;
        if (posted != undefined) {
            this.lastPostingSignal.set(posted);
        }
        return result;
    }

    /**
     * Loads the forms the balance sheet and the income statement of a fiscal year can be shown in, each with the one
     * that applies to the fiscal year.
     * @param id - The id of the fiscal year.
     * @returns The forms of both statements, with their names in the language of the request.
     */
    async resolveStatementFormChoices(id: string): Promise<BookkeepingStatementFormChoicesModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.statementForms);
        return await firstValueFrom(this.http.get<BookkeepingStatementFormChoicesModel>(url));
    }

    /**
     * Loads the export of a fiscal year for a tax audit, a zip archive of its accounts, entries and documents.
     * @param id - The id of the fiscal year.
     * @param options - Whether it holds the documents, which it does by default.
     * @returns The archive, with the name the api gives it.
     */
    async resolveExport(id: string, options: BookkeepingExportOptionsModel): Promise<BookkeepingFile> {
        const params: BookkeepingParams = options.documents == undefined ? {} : { documents: String(options.documents) };
        return await this.resolveFile(this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.export), params, 'export.zip');
    }

    /**
     * Posts an entry. Rejects with the error of the request when the api refuses it, like for an entry into a closed
     * fiscal year.
     * @param entry - The entry, with its days at midnight UTC and its amounts as decimal strings.
     * @returns The entry posted, with its lines and its number in its fiscal year.
     */
    async postEntry(entry: NewJournalEntryModel): Promise<JournalEntryDetailsModel> {
        const posted: JournalEntryDetailsModel = BookkeepingJsonUtilities.toEntryDetails(
            await firstValueFrom(this.http.post<JournalEntryDetailsModel>(this.resolveUrl(this.config.paths.entries), entry))
        );
        this.lastPostingSignal.set(posted);
        return posted;
    }

    /**
     * Reverses an entry: posts its lines with debit and credit swapped. Rejects with the error of the request when the
     * api refuses it, like for an entry reversed already.
     * @param id - The id of the entry.
     * @param reversal - The day the reversal is booked on, at midnight UTC, and why.
     * @returns The reversal posted.
     */
    async reverseEntry(id: string, reversal: JournalEntryReversalModel): Promise<JournalEntryDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.entries, id, this.config.paths.reversal);
        const posted: JournalEntryDetailsModel = BookkeepingJsonUtilities.toEntryDetails(
            await firstValueFrom(this.http.post<JournalEntryDetailsModel>(url, reversal))
        );
        this.lastPostingSignal.set(posted);
        return posted;
    }

    /**
     * Loads a page of the journal: the entries with their lines. Rejects with the error of the request when the api
     * refuses the query, like for an account the books don't have.
     * @param query - The page, and the fiscal year, the days and the account to filter by, the days at midnight UTC.
     * @returns The entries of the page, by posting day and number, how many there are on all pages together, and the
     * debits and the credits of all of them, only of their lines on the account of the query when it names one.
     */
    async resolveEntries(query: JournalEntryQueryModel): Promise<JournalEntryPageModel> {
        const { page, limit, fiscalYearId, from, until, accountId } = query;
        const params: BookkeepingParams = {
            page: String(page),
            limit: String(limit),
            ...fiscalYearId == undefined ? {} : { fiscalYearId },
            ...from == undefined ? {} : { from: BookkeepingDayUtilities.getQueryValue(from) },
            ...until == undefined ? {} : { until: BookkeepingDayUtilities.getQueryValue(until) },
            ...accountId == undefined ? {} : { accountId }
        };
        const entries: JournalEntryPageModel = await firstValueFrom(
            this.http.get<JournalEntryPageModel>(this.resolveUrl(this.config.paths.entries), { params })
        );
        return { ...entries, items: entries.items.map(entry => BookkeepingJsonUtilities.toEntryDetails(entry)) };
    }

    /**
     * Loads the journal of a range as a pdf.
     * @param from - The first day, at midnight UTC.
     * @param until - The last day, at midnight UTC.
     * @returns The pdf, with the name the api gives it.
     */
    async resolveJournalPdf(from: Date, until: Date): Promise<BookkeepingFile> {
        return await this.resolveFile(this.resolvePdfUrl(this.config.paths.journal), this.getRangeParams(from, until), 'journal.pdf');
    }

    /**
     * Loads the ledger of an account: what was booked on it on the days of a range.
     * @param accountId - The id of the account.
     * @param from - The first day, at midnight UTC.
     * @param until - The last day, at midnight UTC.
     * @returns The lines with the balance after each, and the balances before and after them.
     */
    async resolveLedger(accountId: string, from: Date, until: Date): Promise<BookkeepingLedgerReportModel> {
        const ledger: BookkeepingLedgerReportModel = await firstValueFrom(this.http.get<BookkeepingLedgerReportModel>(
            this.resolveUrl(this.config.paths.ledger),
            { params: { accountId, ...this.getRangeParams(from, until) } }
        ));
        return BookkeepingJsonUtilities.toLedger(ledger);
    }

    /**
     * Loads the ledger of an account as a pdf.
     * @param accountId - The id of the account.
     * @param from - The first day, at midnight UTC.
     * @param until - The last day, at midnight UTC.
     * @returns The pdf, with the name the api gives it.
     */
    async resolveLedgerPdf(accountId: string, from: Date, until: Date): Promise<BookkeepingFile> {
        return await this.resolveFile(
            this.resolvePdfUrl(this.config.paths.ledger),
            { accountId, ...this.getRangeParams(from, until) },
            'ledger.pdf'
        );
    }

    /**
     * Loads the trial balance of a fiscal year: the sums and the balance of every account booked on.
     * @param fiscalYearId - The id of the fiscal year.
     * @param until - The last day whose entries count, at midnight UTC, or undefined for the end of the fiscal year.
     * @returns A row per account, and the sums of every column.
     */
    async resolveTrialBalance(fiscalYearId: string, until: Date | undefined): Promise<BookkeepingTrialBalanceModel> {
        const trialBalance: BookkeepingTrialBalanceModel = await firstValueFrom(this.http.get<BookkeepingTrialBalanceModel>(
            this.resolveUrl(this.config.paths.trialBalance),
            { params: this.getTrialBalanceParams(fiscalYearId, until) }
        ));
        return BookkeepingJsonUtilities.toTrialBalance(trialBalance);
    }

    /**
     * Loads the trial balance of a fiscal year as a pdf.
     * @param fiscalYearId - The id of the fiscal year.
     * @param until - The last day whose entries count, at midnight UTC, or undefined for the end of the fiscal year.
     * @returns The pdf, with the name the api gives it.
     */
    async resolveTrialBalancePdf(fiscalYearId: string, until: Date | undefined): Promise<BookkeepingFile> {
        return await this.resolveFile(
            this.resolvePdfUrl(this.config.paths.trialBalance),
            this.getTrialBalanceParams(fiscalYearId, until),
            'trial-balance.pdf'
        );
    }

    /**
     * Loads the balance sheet or the income statement of a fiscal year.
     * @param type - Which of both.
     * @param fiscalYearId - The id of the fiscal year.
     * @param form - The id of the form, or undefined for the one the api resolves for the fiscal year.
     * @returns The statement, its positions in their order with the figures of the year before.
     */
    async resolveStatement(
        type: BookkeepingStatementType,
        fiscalYearId: string,
        form: string | undefined
    ): Promise<BookkeepingStatementModel> {
        const statement: BookkeepingStatementModel = await firstValueFrom(this.http.get<BookkeepingStatementModel>(
            this.resolveUrl(this.getStatementPath(type)),
            { params: this.getStatementParams(fiscalYearId, form) }
        ));
        return BookkeepingJsonUtilities.toStatement(statement);
    }

    /**
     * Loads the balance sheet or the income statement of a fiscal year as a pdf.
     * @param type - Which of both.
     * @param fiscalYearId - The id of the fiscal year.
     * @param form - The id of the form, or undefined for the one the api resolves for the fiscal year.
     * @returns The pdf, with the name the api gives it.
     */
    async resolveStatementPdf(type: BookkeepingStatementType, fiscalYearId: string, form: string | undefined): Promise<BookkeepingFile> {
        const fallbackName: string = type === BookkeepingStatementType.BALANCE_SHEET ? 'balance-sheet.pdf' : 'income-statement.pdf';
        return await this.resolveFile(
            this.resolvePdfUrl(this.getStatementPath(type)),
            this.getStatementParams(fiscalYearId, form),
            fallbackName
        );
    }

    /**
     * Loads a page of the expenses, the latest document first.
     * @param query - The page, and a text to find in the document number or the name of the supplier.
     * @returns The expenses of the page, and how many there are on all pages together.
     */
    async resolveExpenses(query: ExpenseQueryModel): Promise<PaginationResult<ExpenseModel>> {
        const { page, limit, search } = query;
        const params: BookkeepingParams = { page: String(page), limit: String(limit), ...search == undefined ? {} : { search } };
        const expenses: PaginationResult<ExpenseModel> = await firstValueFrom(
            this.http.get<PaginationResult<ExpenseModel>>(this.resolveUrl(this.config.paths.expenses), { params })
        );
        return { ...expenses, items: expenses.items.map(expense => BookkeepingJsonUtilities.toExpense(expense)) };
    }

    /**
     * Enters an expense as a draft, which is changed until it is recorded. Rejects with the error of the request when the
     * api refuses it, like for an account the books don't have.
     * @param expense - The expense, with its days at midnight UTC and its amounts as decimal strings.
     * @returns The draft.
     */
    async createExpense(expense: ExpenseDataModel): Promise<ExpenseModel> {
        const created: ExpenseModel = await firstValueFrom(
            this.http.post<ExpenseModel>(this.resolveUrl(this.config.paths.expenses), expense)
        );
        return BookkeepingJsonUtilities.toExpense(created);
    }

    /**
     * Changes a draft. Rejects with the error of the request when the api refuses it, like for a recorded expense.
     * @param id - The id of the expense.
     * @param expense - Everything the expense states, with its days at midnight UTC.
     * @returns The draft changed.
     */
    async updateExpense(id: string, expense: ExpenseDataModel): Promise<ExpenseModel> {
        const updated: ExpenseModel = await firstValueFrom(
            this.http.put<ExpenseModel>(this.resolveUrl(this.config.paths.expenses, id), expense)
        );
        return BookkeepingJsonUtilities.toExpense(updated);
    }

    /**
     * Deletes a draft. Rejects with the error of the request when the api refuses it, like for a recorded expense.
     * @param id - The id of the expense.
     */
    async deleteExpense(id: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.expenses, id)));
    }

    /**
     * Records a draft, which posts it on its document date. It isn't changed afterwards, only corrected. Rejects with the
     * error of the request when the api refuses it, like for a day of a closed fiscal year.
     * @param id - The id of the expense.
     * @returns The expense recorded, with the entry that posted it.
     */
    async recordExpense(id: string): Promise<ExpenseModel> {
        const url: string = this.resolveUrl(this.config.paths.expenses, id, this.config.paths.recording);
        const recorded: ExpenseModel = BookkeepingJsonUtilities.toExpense(
            await firstValueFrom(this.http.post<ExpenseModel>(url, undefined))
        );
        this.lastPostingSignal.set(recorded);
        return recorded;
    }

    /**
     * Corrects a recorded expense: records the expense that replaces it, and reverses the entry of the one it corrects.
     * An expense is corrected once. Rejects with the error of the request when the api refuses it.
     * @param id - The id of the expense to correct.
     * @param expense - The expense that replaces it, with its days at midnight UTC.
     * @returns The expense recorded in its place.
     */
    async correctExpense(id: string, expense: ExpenseDataModel): Promise<ExpenseModel> {
        const url: string = this.resolveUrl(this.config.paths.expenses, id, this.config.paths.correction);
        const correction: ExpenseModel = BookkeepingJsonUtilities.toExpense(
            await firstValueFrom(this.http.post<ExpenseModel>(url, expense))
        );
        this.lastPostingSignal.set(correction);
        return correction;
    }

    /**
     * Uploads the receipt of an expense, which the api archives unchanged.
     * @param file - The file, like the pdf of the invoice received.
     * @returns The receipt, whose id an expense names.
     */
    async createReceipt(file: File): Promise<ExpenseReceiptModel> {
        const form: FormData = new FormData();
        form.append('file', file, file.name);
        return await firstValueFrom(this.http.post<ExpenseReceiptModel>(this.resolveUrl(this.config.paths.receipts), form));
    }

    /**
     * Loads the file of a receipt.
     * @param id - The id of the receipt.
     * @returns The file, with the name it was uploaded with.
     */
    async resolveReceiptFile(id: string): Promise<BookkeepingFile> {
        return await this.resolveFile(this.getReceiptFileUrl(id), {}, 'receipt');
    }

    /**
     * Gets the url of the file of a receipt, which the requests of the app's HttpClient load with its authentication.
     * @param id - The id of the receipt.
     * @returns The url.
     */
    getReceiptFileUrl(id: string): string {
        return this.resolveUrl(this.config.paths.receipts, id, this.config.paths.receiptFile);
    }

    private getStatementPath(type: BookkeepingStatementType): string {
        switch (type) {
            case BookkeepingStatementType.BALANCE_SHEET: {
                return this.config.paths.balanceSheet;
            }
            case BookkeepingStatementType.INCOME_STATEMENT: {
                return this.config.paths.incomeStatement;
            }
        }
    }

    private getRangeParams(from: Date, until: Date): BookkeepingParams {
        return { from: BookkeepingDayUtilities.getQueryValue(from), until: BookkeepingDayUtilities.getQueryValue(until) };
    }

    private getTrialBalanceParams(fiscalYearId: string, until: Date | undefined): BookkeepingParams {
        return { fiscalYearId, ...until == undefined ? {} : { until: BookkeepingDayUtilities.getQueryValue(until) } };
    }

    private getStatementParams(fiscalYearId: string, form: string | undefined): BookkeepingParams {
        return { fiscalYearId, ...form == undefined ? {} : { form } };
    }

    private async resolveFile(url: string, params: BookkeepingParams, fallbackName: string): Promise<BookkeepingFile> {
        const response: HttpResponse<Blob> = await firstValueFrom(
            this.http.get(url, { params, responseType: 'blob', observe: 'response' })
        );
        // the api names the file, like after the fiscal year. A browser hides the header of another origin that didn't
        // expose it, and the file keeps the name of what it is then.
        const name: string = BookkeepingFileUtilities.findFileName(response.headers.get('content-disposition')) ?? fallbackName;
        return { name, content: response.body ?? new Blob() };
    }

    // a report is a pdf at its own path with .pdf after it.
    private resolvePdfUrl(path: string): string {
        return `${this.resolveUrl(path)}.pdf`;
    }

    // the paths are the config's as they are, as some hold a slash, like 'reports/journal'. Only ids are encoded.
    private resolveUrl(path: string, id?: string, subPath?: string): string {
        if (this.config.baseUrl == undefined) {
            throw new Error('The BookkeepingService needs the url of the bookkeeping routes of your api. '
                + 'Add provideBookkeepingConfig({ baseUrl }) to the providers of your app.');
        }
        return [
            this.config.baseUrl,
            path,
            ...id == undefined ? [] : [encodeURIComponent(id)],
            ...subPath == undefined ? [] : [subPath]
        ].join('/');
    }
}