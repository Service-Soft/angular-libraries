import { HttpClient, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { inject, Service, Signal, signal, WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BookkeepingAccountModel, BookkeepingClosingProposalModel, BookkeepingClosingResultAccountModel, BookkeepingDraftsModel, BookkeepingExportOptionsModel, BookkeepingFiscalYearProposalInputModel, BookkeepingFiscalYearProposalModel, BookkeepingFiscalYearRequirementsInputModel, BookkeepingFiscalYearRequirementsModel, BookkeepingObligationAssessmentDataModel, BookkeepingObligationExporterModel, BookkeepingObligationFillInModel, BookkeepingObligationFulfillmentDataModel, BookkeepingFiscalYearObligationsModel, BookkeepingObligationKindModel, BookkeepingObligationModel, BookkeepingLedgerReportModel, BookkeepingMonthlyResultsModel, BookkeepingSettingsModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementType, BookkeepingTrialBalanceModel, BookkeepingVatMethodModel, BookkeepingWarningModel, ExchangeRateModel, ExpenseDataModel, ExpenseModel, ExpenseQueryModel, ExpenseReceiptModel, ExpenseReceiptProposalModel, ExpenseSupplierAssignmentModel, ExpenseVatAnswerModel, FiscalYearChangeModel, FixedAssetDepreciationMonthModel, FixedAssetDetailsModel, FixedAssetDisposalModel, FixedAssetInputModel, FixedAssetProposalModel, FixedAssetValueChangeInputModel, FixedAssetValueChangeModel, FiscalYearClosingModel, FiscalYearClosingResultModel, FiscalYearModel, FiscalYearReopeningModel, FiscalYearReopeningResultModel, InputTaxObjectDetailsModel, InputTaxObjectInputModel, InputTaxObjectModel, InputTaxObjectProposalModel, InvoiceModel, JournalEntryDetailsModel, JournalEntryPageModel, JournalEntryQueryModel, JournalEntryReceiptLinkInputModel,JournalEntryReversalModel, NewFiscalYearModel, NewJournalEntryModel, NewPostingRuleSetModel, PaginationResult, PostingRuleSetModel, PostingRulesModel, VatAnswerModel, VatInvoiceCorrectionInputModel, VatInvoiceCorrectionPreviewInputModel, VatInvoiceCorrectionPreviewModel, VatInvoiceKindsModel, VatInvoiceSaleQuestionModel, VatMethodOfferModel, VatMethodPreviewModel, VatNumberCheckDetailsModel, VatNumberCheckRequestModel, VatNumberExplanationModel, VatPaymentAccountsModel, VatPurchaseAccountDetailsModel, VatPurchaseQuestionModel, VatQuestionModel, VatReplacementAnswerModel, VatReplacementModel, VatSaleAnswerModel, VatSaleNumberAnswerModel, VatSaleNumberModel, VatSaleQuestionModel, VatStatedKindModel, VatUnchargedKindModel } from 'zibri-contract';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BOOKKEEPING_CONFIG } from './bookkeeping-config.provider';
import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';
import { BookkeepingFile } from './bookkeeping-file.model';
import { BookkeepingFileUtilities } from './bookkeeping-file.utilities';
import { BookkeepingJsonUtilities } from './bookkeeping-json.utilities';
import { BookkeepingPosting } from './bookkeeping-posting.type';
import { BookkeepingSourceDocument } from './bookkeeping-source-document.model';
import { VatSaleQuery } from './vat-sale-query.model';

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

    // the obligations with actions of their conformance, asked once, see findObligationKinds
    private obligationKinds: Promise<BookkeepingObligationKindModel[]> | undefined;

    // the load of the accounts that is running, see resolveAccounts
    private accountsLoad: Promise<BookkeepingAccountModel[]> | undefined;

    // the questions about something sold that aren't answered yet, by what they ask about, see findVatItemQuestion
    private readonly vatItemQuestions: Map<string, Promise<VatSaleQuestionModel | undefined>> = new Map();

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
     * Finds the changes of the VAT method the company needs to make or may make in this calendar year and the next one.
     * @returns The changes, those the law asks for first, none for an api that didn't turn its routes of the VAT on.
     */
    async findVatMethodOffers(): Promise<VatMethodOfferModel[]> {
        const offers: VatMethodOfferModel[] | undefined = await this.find<VatMethodOfferModel[]>(
            `${this.config.paths.settings}/${this.config.paths.vatMethodOffers}`
        );
        return (offers ?? []).map(offer => BookkeepingJsonUtilities.toVatMethodOffer(offer));
    }

    /**
     * Resolves what choosing a VAT method would do to the books, which changes nothing, such as the VAT of each month by
     * it. The api answers it with `vatRoutes` of its bookkeeping controller, from zibri 3.5 on. Rejects with the error of
     * the request when the api would refuse the method.
     * @param method - The method, with its first day at midnight UTC.
     * @returns What it would do.
     */
    async resolveVatMethodPreview(method: BookkeepingVatMethodModel): Promise<VatMethodPreviewModel> {
        const url: string = this.resolveUrl(`${this.config.paths.settings}/${this.config.paths.vatMethodPreview}`);
        return BookkeepingJsonUtilities.toVatMethodPreview(await firstValueFrom(this.http.post<VatMethodPreviewModel>(url, method)));
    }

    /**
     * Chooses the VAT method of the books, or replaces it, which posts what corrects the VAT of the entries there are.
     * Rejects with the error of the request when the api refuses it, like for a fiscal year without VAT.
     * @param method - The method, with its first day at midnight UTC.
     * @returns The settings with the method.
     */
    async updateVatMethod(method: BookkeepingVatMethodModel): Promise<BookkeepingSettingsModel> {
        const settings: BookkeepingSettingsModel = BookkeepingJsonUtilities.toSettings(await firstValueFrom(
            this.http.patch<BookkeepingSettingsModel>(this.resolveUrl(this.config.paths.settings), { vatMethod: method })
        ));
        this.lastPostingSignal.set(settings);
        return settings;
    }

    /**
     * Finds what the books need to know before the VAT of each month is complete, which the api answers with `vatRoutes`
     * of its bookkeeping controller, from zibri 3.5 on.
     * @returns The questions, the earliest entry first, none without a VAT method.
     */
    async findVatQuestions(): Promise<VatQuestionModel[]> {
        return await firstValueFrom(this.http.get<VatQuestionModel[]>(this.resolveUrl(this.config.paths.vatQuestions)));
    }

    /**
     * Says what a posted entry means for the VAT, which answers a question about it, once. Rejects with the error of the
     * request when the api refuses it, like for VAT the entry doesn't book.
     * @param entryId - The id of the entry.
     * @param answer - What it means, with its amounts as decimal strings.
     * @returns The entry.
     */
    async answerVatQuestion(entryId: string, answer: VatAnswerModel): Promise<JournalEntryDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.entries, entryId, this.config.paths.vatRecords);
        const entry: JournalEntryDetailsModel = BookkeepingJsonUtilities.toEntryDetails(
            await firstValueFrom(this.http.post<JournalEntryDetailsModel>(url, answer))
        );
        this.lastPostingSignal.set(entry);
        return entry;
    }

    /**
     * Loads what to ask about an amount of an expense, like one without VAT. Rejects with a 404 for an api that didn't turn its
     * routes of the VAT on.
     * @param day - The day of the document, at midnight UTC.
     * @param countryId - The code of the country the supplier is based in, undefined while it isn't known, which answers
     * no kinds.
     * @param rate - The VAT rate in percent the document states for the amount, 0 for one without VAT.
     * @returns The question with its answers.
     */
    async resolveVatPurchaseQuestion(day: Date, countryId: string | undefined, rate: number = 0): Promise<VatPurchaseQuestionModel> {
        const params: BookkeepingParams = {
            day: BookkeepingDayUtilities.getQueryValue(day),
            ...countryId == undefined ? {} : { countryId },
            ...rate === 0 ? {} : { rate: String(rate) }
        };
        return await firstValueFrom(
            this.http.get<VatPurchaseQuestionModel>(this.resolveUrl(this.config.paths.vatPurchaseQuestion), { params })
        );
    }

    /**
     * Resolves what a currency is worth on a day, as an expense in it is posted. Rejects with a 404 for an api that didn't turn the
     * route on, and with the error of the request while the api can't load the rate.
     * @param currency - The code of the currency, like 'USD'.
     * @param day - The day, at midnight UTC.
     * @returns How much of the currency one unit of the currency of the books is, null for a currency no rate is published of.
     */
    async resolveExchangeRate(currency: string, day: Date): Promise<ExchangeRateModel> {
        const params: BookkeepingParams = { currency, day: BookkeepingDayUtilities.getQueryValue(day) };
        return BookkeepingJsonUtilities.toExchangeRate(
            await firstValueFrom(this.http.get<ExchangeRateModel>(this.resolveUrl(this.config.paths.exchangeRate), { params }))
        );
    }

    /**
     * Finds the accounts of the posting rules for VAT the company owes itself instead of a supplier, for its input tax and
     * for import VAT, with what each holds the VAT of.
     * @returns The accounts, none for an api that didn't turn its routes of the VAT on.
     */
    async findVatPurchaseAccounts(): Promise<VatPurchaseAccountDetailsModel[]> {
        return await this.find<VatPurchaseAccountDetailsModel[]>(this.config.paths.vatPurchaseAccounts) ?? [];
    }

    /**
     * Finds the accounts by which an entry needs to say what the VAT of something bought or sold is: those of either, each
     * with what to ask about it, and those it is paid from or owed on.
     * @returns The accounts, none for an api that didn't turn its routes of the VAT on.
     */
    async findVatPaymentAccounts(): Promise<VatPaymentAccountsModel> {
        return BookkeepingJsonUtilities.toVatPaymentAccounts(
            await this.find<VatPaymentAccountsModel>(this.config.paths.vatPaymentAccounts) ?? { questions: [], paidFromAccountIds: [], costAccountIds: [] }
        );
    }

    /**
     * Finds what may be sold without VAT although it isn't exempt, like a service for a business abroad, which a revenue
     * account of the posting rules and what an entry means for the VAT name.
     * @returns The kinds, none for an api that didn't turn its routes of the VAT on.
     */
    async findVatUnchargedKinds(): Promise<VatUnchargedKindModel[]> {
        return await this.find<VatUnchargedKindModel[]>(this.config.paths.vatUnchargedKinds) ?? [];
    }

    /**
     * Finds what a return states apart of what is sold with VAT or exempt from it, like the rent of a building, which what an
     * entry means for the VAT may name.
     * @returns The kinds, none for an api that didn't turn its routes of the VAT on.
     */
    async findVatStatedKinds(): Promise<VatStatedKindModel[]> {
        return await this.find<VatStatedKindModel[]>(this.config.paths.vatStatedKinds) ?? [];
    }

    /**
     * Says what the VAT of a recorded expense depends on, like the day its document was received or why it states no VAT,
     * which answers a question about it. What the expense says already stays.
     * @param expenseId - The id of the expense.
     * @param answer - The answer, its days at midnight UTC.
     * @returns The expense.
     */
    async answerExpenseVat(expenseId: string, answer: ExpenseVatAnswerModel): Promise<ExpenseModel> {
        const url: string = this.resolveUrl(this.config.paths.expenses, expenseId, this.config.paths.vatAnswer);
        const expense: ExpenseModel = BookkeepingJsonUtilities.toExpense(await firstValueFrom(this.http.put<ExpenseModel>(url, answer)));
        this.lastPostingSignal.set(expense);
        return expense;
    }

    /**
     * Says which cancelled invoices an issued invoice replaces, or that it replaces none, which answers a question about it.
     * @param invoiceId - The id of the invoice.
     * @param answer - The numbers of the invoices.
     * @returns What it replaces.
     */
    async answerVatReplacement(invoiceId: string, answer: VatReplacementAnswerModel): Promise<VatReplacementModel> {
        const url: string = this.resolveUrl(this.config.paths.invoices, invoiceId, this.config.paths.vatReplacement);
        const replacement: VatReplacementModel = BookkeepingJsonUtilities.toVatReplacement(
            await firstValueFrom(this.http.put<VatReplacementModel>(url, answer))
        );
        this.lastPostingSignal.set(replacement);
        return replacement;
    }

    /**
     * Finds what to ask about an item of an invoice, like whether it is a service or goods, with the VAT each answer states. Sends
     * one request for all items that ask the same at once.
     * @param sale - What is known of what was sold.
     * @returns The question, undefined for an api that didn't turn its routes of the VAT on.
     */
    async findVatItemQuestion({ day, countryId, isBusiness, vatNumber }: VatSaleQuery): Promise<VatSaleQuestionModel | undefined> {
        const params: BookkeepingParams = {
            day: BookkeepingDayUtilities.getQueryValue(day),
            countryId,
            isBusiness: String(isBusiness),
            ...vatNumber == undefined ? {} : { vatNumber }
        };
        const key: string = JSON.stringify(params);
        const question: Promise<VatSaleQuestionModel | undefined> = this.vatItemQuestions.get(key)
            ?? this.find<VatSaleQuestionModel>(this.config.paths.vatSaleQuestion, params);
        this.vatItemQuestions.set(key, question);
        try {
            return await question;
        }
        finally {
            this.vatItemQuestions.delete(key);
        }
    }

    /**
     * Has the VAT ID of a customer checked at the office that knows it. Rejects with a 409 for an api that checks none, and with a
     * 400 for one the office doesn't check, like one of its own country.
     * @param request - The VAT ID, with what is known of the customer.
     * @returns The check, `OPEN` while the office can't be reached.
     */
    async resolveVatNumberCheck(request: VatNumberCheckRequestModel): Promise<VatNumberCheckDetailsModel> {
        return BookkeepingJsonUtilities.toVatNumberCheck(
            await firstValueFrom(this.http.post<VatNumberCheckDetailsModel>(this.resolveUrl(this.config.paths.vatNumberChecks), request))
        );
    }

    /**
     * Resolves what an issued invoice doesn't say about its items that charge no VAT.
     * @param invoiceId - The id of the invoice.
     * @returns The items, with what to ask about each of them.
     */
    async resolveVatSaleQuestion(invoiceId: string): Promise<VatInvoiceSaleQuestionModel> {
        const url: string = this.resolveUrl(this.config.paths.invoices, invoiceId, this.config.paths.vatSaleQuestion);
        return await firstValueFrom(this.http.get<VatInvoiceSaleQuestionModel>(url));
    }

    /**
     * Says what was sold with the items of an issued invoice that charge no VAT, which answers a question about it.
     * @param invoiceId - The id of the invoice.
     * @param answer - What each of the items is, in the order `resolveVatSaleQuestion` answers them in.
     * @returns What was sold.
     */
    async answerVatSale(invoiceId: string, answer: VatSaleAnswerModel): Promise<VatInvoiceKindsModel> {
        const url: string = this.resolveUrl(this.config.paths.invoices, invoiceId, this.config.paths.vatSaleAnswer);
        const kinds: VatInvoiceKindsModel = BookkeepingJsonUtilities.toVatInvoiceKinds(
            await firstValueFrom(this.http.put<VatInvoiceKindsModel>(url, answer))
        );
        this.lastPostingSignal.set(kinds);
        return kinds;
    }

    /**
     * Says the VAT ID the customer of an issued invoice told later, which answers a question about it.
     * @param invoiceId - The id of the invoice.
     * @param answer - The VAT ID.
     * @returns The VAT ID as the books keep it.
     */
    async answerInvoiceVatNumber(invoiceId: string, answer: VatSaleNumberAnswerModel): Promise<VatSaleNumberModel> {
        return await this.answerVatNumber(this.config.paths.invoices, invoiceId, answer);
    }

    /**
     * Says the VAT ID the customer of an entry posted by hand told later, which answers a question about it.
     * @param entryId - The id of the entry.
     * @param answer - The VAT ID.
     * @returns The VAT ID as the books keep it.
     */
    async answerEntryVatNumber(entryId: string, answer: VatSaleNumberAnswerModel): Promise<VatSaleNumberModel> {
        return await this.answerVatNumber(this.config.paths.entries, entryId, answer);
    }

    /**
     * Says why a customer is a business although the check of its VAT ID says otherwise, which answers a question about it. It
     * counts for every invoice of this customer.
     * @param checkId - The id of the check.
     * @param answer - Why.
     * @returns The check.
     */
    async explainVatNumber(checkId: string, answer: VatNumberExplanationModel): Promise<VatNumberCheckDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.vatNumberChecks, checkId, this.config.paths.vatNumberExplanation);
        const check: VatNumberCheckDetailsModel = BookkeepingJsonUtilities.toVatNumberCheck(
            await firstValueFrom(this.http.put<VatNumberCheckDetailsModel>(url, answer))
        );
        this.lastPostingSignal.set(check);
        return check;
    }

    /**
     * Resolves what would be issued in place of an invoice that states its VAT wrongly, which changes nothing. Rejects with
     * the error of the request when the api refuses it, like for an invoice that is credited in part.
     * @param invoiceId - The id of the invoice.
     * @param input - What it would state, whose VAT the api proposes where it is left out.
     * @returns The items with their VAT, the VAT they may state and the totals.
     */
    async resolveVatInvoiceCorrectionPreview(
        invoiceId: string,
        input: VatInvoiceCorrectionPreviewInputModel
    ): Promise<VatInvoiceCorrectionPreviewModel> {
        const url: string = this.resolveUrl(this.config.paths.invoices, invoiceId, this.config.paths.vatCorrectionPreview);
        return await firstValueFrom(this.http.post<VatInvoiceCorrectionPreviewModel>(url, input));
    }

    /**
     * Cancels an invoice that states its VAT wrongly and issues another one in its place, which are both sent to the
     * customer. What is paid of it moves to the new one.
     * @param invoiceId - The id of the invoice.
     * @param input - What the new one states.
     * @returns The new invoice.
     */
    async correctInvoiceVat(invoiceId: string, input: VatInvoiceCorrectionInputModel): Promise<InvoiceModel> {
        const url: string = this.resolveUrl(this.config.paths.invoices, invoiceId, this.config.paths.vatCorrection);
        const invoice: InvoiceModel = BookkeepingJsonUtilities.toInvoice(await firstValueFrom(this.http.post<InvoiceModel>(url, input)));
        this.lastPostingSignal.set(invoice);
        return invoice;
    }

    /**
     * Resolves the url of the list of the input tax to correct, like the baseUrl of an EntityService of it.
     * @returns The url.
     */
    resolveInputTaxObjectsUrl(): string {
        return this.resolveUrl(this.config.paths.inputTaxObjects);
    }

    /**
     * Finds what the input tax is corrected of, like a machine a company bought before it charged VAT, with what is
     * corrected.
     * @returns The whole list, none for an api without its routes.
     */
    async findInputTaxObjects(): Promise<InputTaxObjectDetailsModel[]> {
        const objects: InputTaxObjectDetailsModel[] = await this.find<InputTaxObjectDetailsModel[]>(this.config.paths.inputTaxObjects) ?? [];
        return objects.map(details => BookkeepingJsonUtilities.toInputTaxObjectDetails(details));
    }

    /**
     * Resolves what the books know of a fixed asset or an expense whose input tax may have to be corrected.
     * @param of - The id of the one or the other.
     * @returns What adding it to the list starts with. Its amounts are null where the books don't hold them.
     */
    async resolveInputTaxObjectProposal(of: { fixedAssetId: string } | { expenseId: string }): Promise<InputTaxObjectProposalModel> {
        const url: string = this.resolveUrl(this.config.paths.inputTaxObjects, this.config.paths.inputTaxObjectProposal);
        return BookkeepingJsonUtilities.toInputTaxObject(
            await firstValueFrom(this.http.get<InputTaxObjectProposalModel>(url, { params: of }))
        );
    }

    /**
     * Adds something to the list of the input tax to correct, which posts what is corrected of it so far.
     * @param input - What it is, its days at midnight UTC.
     * @returns The object.
     */
    async createInputTaxObject(input: InputTaxObjectInputModel): Promise<InputTaxObjectModel> {
        const object: InputTaxObjectModel = BookkeepingJsonUtilities.toInputTaxObject(
            await firstValueFrom(this.http.post<InputTaxObjectModel>(this.resolveInputTaxObjectsUrl(), input))
        );
        this.lastPostingSignal.set(object);
        return object;
    }

    /**
     * Changes something on the list of the input tax to correct, like with the day it was sold, which corrects what was
     * posted for it.
     * @param id - The id of it.
     * @param input - What it is, its days at midnight UTC.
     * @returns The object.
     */
    async updateInputTaxObject(id: string, input: InputTaxObjectInputModel): Promise<InputTaxObjectModel> {
        const object: InputTaxObjectModel = BookkeepingJsonUtilities.toInputTaxObject(
            await firstValueFrom(this.http.put<InputTaxObjectModel>(this.resolveUrl(this.config.paths.inputTaxObjects, id), input))
        );
        this.lastPostingSignal.set(object);
        return object;
    }

    /**
     * Takes something off the list of the input tax to correct, and what was posted for it back.
     * @param id - The id of it.
     */
    async deleteInputTaxObject(id: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl(this.config.paths.inputTaxObjects, id)));
        this.lastPostingSignal.set({ id });
    }

    /**
     * Loads the accounts of the books. Calls while a load is running get its answer, rather than loading them again.
     * @returns Every account, by number.
     */
    async resolveAccounts(): Promise<BookkeepingAccountModel[]> {
        // the rows of a form, like the lines of an entry, each load the options of their account at once. Only the
        // running load is shared, so a later call still gets an account added since.
        this.accountsLoad ??= this.loadAccounts();
        return await this.accountsLoad;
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
     * Deletes the latest fiscal year while nothing is in it, `DELETE /fiscal-years/:id`, which the api answers with
     * `fiscalYearDeletionRoute` of its `BookkeepingController`. Rejects with the error of the request when the api refuses
     * it, like for one with entries or one closed before.
     * @param id - The id of the fiscal year.
     * @returns The fiscal year deleted.
     */
    async deleteFiscalYear(id: string): Promise<FiscalYearModel> {
        const deleted: FiscalYearModel = await firstValueFrom(
            this.http.delete<FiscalYearModel>(this.resolveUrl(this.config.paths.fiscalYears, id))
        );
        return BookkeepingJsonUtilities.toFiscalYear(deleted);
    }

    /**
     * Records that the annual statement of a fiscal year was started, `POST /fiscal-years/:id/annual-statement`, which the
     * api answers with `annualStatementStartRoute` of its `BookkeepingController`. Once is enough: again, it stays as it
     * was.
     * @param id - The id of the fiscal year.
     * @returns The fiscal year.
     */
    async startAnnualStatement(id: string): Promise<FiscalYearModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.annualStatementStart);
        return BookkeepingJsonUtilities.toFiscalYear(await firstValueFrom(this.http.post<FiscalYearModel>(url, {})));
    }

    /**
     * Loads the fiscal year to add next for what the user entered so far, prefilled from the latest one and the chart
     * of accounts of the api, with what it needs before it is added, what to know about it and what applies to it,
     * `POST /fiscal-years/proposal`, which the api answers with `fiscalYearProposalRoute` of its `BookkeepingController`.
     * @param input - What the user entered so far, none by default.
     * @returns The proposal.
     */
    async resolveFiscalYearProposal(input: BookkeepingFiscalYearProposalInputModel = {}): Promise<BookkeepingFiscalYearProposalModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, this.config.paths.fiscalYearProposal);
        return await firstValueFrom(this.http.post<BookkeepingFiscalYearProposalModel>(url, input));
    }

    /**
     * Loads what a fiscal year needs and what applies to it, as it is stored or with the conformances of the input,
     * `POST /fiscal-years/:id/requirements`, which the api answers with `fiscalYearRequirementsRoute` of its
     * `BookkeepingController`.
     * @param id - The id of the fiscal year.
     * @param input - What it is judged by in place of what it stores, none by default.
     * @returns What it needs and what applies to it.
     */
    async resolveFiscalYearRequirements(
        id: string,
        input: BookkeepingFiscalYearRequirementsInputModel = {}
    ): Promise<BookkeepingFiscalYearRequirementsModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.fiscalYearRequirements);
        return await firstValueFrom(this.http.post<BookkeepingFiscalYearRequirementsModel>(url, input));
    }

    /**
     * Finds the posting rule sets of a fiscal year, or of all of them, as the api orders them: the one valid from its start
     * first.
     * @param fiscalYearId - The id of the fiscal year. Every fiscal year without one.
     * @returns The rule sets, by the day they are valid from.
     */
    async findPostingRuleSets(fiscalYearId?: string): Promise<PostingRuleSetModel[]> {
        const ruleSets: PostingRuleSetModel[] = await firstValueFrom(this.http.get<PostingRuleSetModel[]>(
            this.resolveUrl(this.config.paths.postingRuleSets),
            { params: fiscalYearId == undefined ? {} : { fiscalYearId } }
        ));
        return ruleSets.map(ruleSet => ({ ...ruleSet, validFrom: new Date(ruleSet.validFrom) }));
    }

    /**
     * Adds a posting rule set to an open fiscal year. Rejects with the error of the request when the api refuses it,
     * like for rules that name an account that doesn't exist.
     * @param ruleSet - The rule set, valid from the start of the fiscal year without a `validFrom`.
     * @returns The rule set added.
     */
    async createPostingRuleSet(ruleSet: NewPostingRuleSetModel): Promise<PostingRuleSetModel> {
        const created: PostingRuleSetModel = await firstValueFrom(
            this.http.post<PostingRuleSetModel>(this.resolveUrl(this.config.paths.postingRuleSets), ruleSet)
        );
        return { ...created, validFrom: new Date(created.validFrom) };
    }

    /**
     * Replaces the rules of a posting rule set of an open fiscal year. Rejects with the error of the request when the api
     * refuses them, like for rules the conformances of the fiscal year need more of.
     * @param id - The id of the rule set.
     * @param rules - The rules.
     * @returns The rule set with its rules replaced.
     */
    async updatePostingRuleSet(id: string, rules: PostingRulesModel): Promise<PostingRuleSetModel> {
        const updated: PostingRuleSetModel = await firstValueFrom(
            this.http.put<PostingRuleSetModel>(this.resolveUrl(this.config.paths.postingRuleSets, id), rules)
        );
        return { ...updated, validFrom: new Date(updated.validFrom) };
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
     * Loads the equity account the api proposes for the result of a fiscal year when it is closed: the one the closing
     * of the year before carried its result into, else the one of its chart of accounts.
     * @param id - The id of the fiscal year.
     * @returns The proposal, whose resultAccountId is null for none.
     */
    async resolveClosingResultAccount(id: string): Promise<BookkeepingClosingResultAccountModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, id, this.config.paths.closingResultAccount);
        return await firstValueFrom(this.http.get<BookkeepingClosingResultAccountModel>(url));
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
     * Loads what the conformances ask of a closed fiscal year, like filing its E-Bilanz or adopting its annual accounts,
     * or with expected, what an open one will ask once it is closed, none done yet, with `?expected=true` of zibri 3.5,
     * each with its deadline and when it was done.
     * @param fiscalYearId - The id of the fiscal year.
     * @param expected - Whether those an open fiscal year will have are asked for.
     * @returns The obligations, none for an open fiscal year unless expected.
     */
    async resolveObligations(fiscalYearId: string, expected: boolean = false): Promise<BookkeepingObligationModel[]> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, fiscalYearId, this.config.paths.obligations);
        return await firstValueFrom(this.http.get<BookkeepingObligationModel[]>(url, expected ? { params: { expected: true } } : {}));
    }

    /**
     * Finds the drafts dated inside a fiscal year, the expenses not recorded and the invoices not issued, which the api
     * answers with `fiscalYearDraftsRoute` of its bookkeeping controller, from zibri 3.5 on.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns The drafts.
     */
    async findDrafts(fiscalYearId: string): Promise<BookkeepingDraftsModel> {
        const url: string = this.resolveUrl(this.config.paths.fiscalYears, fiscalYearId, this.config.paths.drafts);
        return await firstValueFrom(this.http.get<BookkeepingDraftsModel>(url));
    }

    /**
     * Finds the obligations of every closed fiscal year, and those of a part of an open one like the return of the VAT of a
     * month, in one request, which the api answers with `obligationsRoute` of its bookkeeping controller, from zibri 3.5 on.
     * @returns The obligations per fiscal year, the earliest first.
     */
    async findObligations(): Promise<BookkeepingFiscalYearObligationsModel[]> {
        return await firstValueFrom(this.http.get<BookkeepingFiscalYearObligationsModel[]>(this.resolveUrl(this.config.paths.obligations)));
    }

    /**
     * Finds what the conformances of the fiscal year the current day falls in warn of, like the revenue of a small
     * business nearing its limit, which the api answers with `warningsRoute` of its bookkeeping controller, from zibri
     * 3.5 on.
     * @returns The warnings, none while no fiscal year holds the current day.
     */
    async findWarnings(): Promise<BookkeepingWarningModel[]> {
        return await firstValueFrom(this.http.get<BookkeepingWarningModel[]>(this.resolveUrl(this.config.paths.warnings)));
    }

    /**
     * Finds the obligations of the api with actions of their conformance, like filing the E-Bilanz, which an app shows
     * with an action of provideAnnualStatementObligationActions. The api answers them with `obligationKindsRoute` of
     * its bookkeeping controller, from zibri 3.5 on, without a login. They are of its configuration, so they are asked
     * once, and again only after that failed.
     * @returns The obligations with actions of their conformance.
     */
    async findObligationKinds(): Promise<BookkeepingObligationKindModel[]> {
        this.obligationKinds ??= this.requestObligationKinds();
        return await this.obligationKinds;
    }

    /**
     * Records an obligation that is fulfilled by hand as done, like adopting the annual accounts, or changes the day it
     * was done on, one with an `amount` with what was filed to pay. Rejects with the error of the request when the api refuses it, like for one that what fulfills it
     * records, such as filing the E-Bilanz.
     * @param fiscalYearId - The id of the fiscal year.
     * @param conformance - The name of the conformance asking for it.
     * @param name - What it is, like `adoption`.
     * @param data - When it was done, and the amount filed.
     * @returns The obligation, done.
     */
    async fulfillObligation(
        fiscalYearId: string,
        conformance: string,
        name: string,
        data: BookkeepingObligationFulfillmentDataModel
    ): Promise<BookkeepingObligationModel> {
        const url: string = this.resolveFulfillmentUrl(fiscalYearId, conformance, name);
        return await firstValueFrom(this.http.put<BookkeepingObligationModel>(url, data));
    }

    /**
     * Records an obligation that is fulfilled by hand as not done again, like one marked as done by mistake.
     * @param fiscalYearId - The id of the fiscal year.
     * @param conformance - The name of the conformance asking for it.
     * @param name - What it is, like `adoption`.
     * @returns The obligation, not done.
     */
    async revokeObligationFulfillment(fiscalYearId: string, conformance: string, name: string): Promise<BookkeepingObligationModel> {
        const url: string = this.resolveFulfillmentUrl(fiscalYearId, conformance, name);
        return await firstValueFrom(this.http.delete<BookkeepingObligationModel>(url));
    }

    /**
     * Loads the document the conformance of an obligation writes for it, like the balance sheet to deposit with the
     * company register, which the api records as issued: an obligation with `documentForms` is marked as done only
     * after. Rejects with the error of the request when the api refuses it, like before the annual accounts were
     * adopted.
     * @param fiscalYearId - The id of the closed fiscal year.
     * @param conformance - The name of the conformance asking for the obligation.
     * @param name - What it is, like `disclosure`.
     * @param form - One of its `documentForms`, like `deposit`.
     * @returns The document, with the name the api gives it.
     */
    async resolveObligationDocument(fiscalYearId: string, conformance: string, name: string, form: string): Promise<BookkeepingFile> {
        const url: string = this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.document);
        return await this.resolveFile(url, { form }, `${name}.xml`);
    }

    /**
     * Loads how to fill in the forms of an obligation with `fillIn` by hand, like a tax return in Mein ELSTER: each
     * field with the value to enter, and the values to compare at the end.
     * @param fiscalYearId - The id of the closed fiscal year.
     * @param conformance - The name of the conformance asking for the obligation.
     * @param name - What it is, like `tax-return`.
     * @returns The fields and checks, in the language of the forms.
     */
    async resolveObligationFillIn(fiscalYearId: string, conformance: string, name: string): Promise<BookkeepingObligationFillInModel> {
        const url: string = this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.fillIn);
        return await firstValueFrom(this.http.get<BookkeepingObligationFillInModel>(url));
    }

    /**
     * Loads the file of an obligation in one of its formats, to file it with another program, like the return of the VAT
     * of a month. Nothing is recorded of it: once filed, it is marked as done. Rejects with the error of the request when
     * the api refuses it, like while a question about the VAT is open.
     * @param fiscalYearId - The id of the fiscal year.
     * @param conformance - The name of the conformance asking for the obligation.
     * @param name - What it is, like `vat-return-2027-01`.
     * @param exporter - One of its `exporters`.
     * @returns The file, with the name the api gives it.
     */
    async resolveObligationExport(
        fiscalYearId: string,
        conformance: string,
        name: string,
        exporter: BookkeepingObligationExporterModel
    ): Promise<BookkeepingFile> {
        const url: string = this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.obligationExport);
        return await this.resolveFile(url, { exporter: exporter.name }, `${name}.${exporter.fileExtension}`);
    }

    /**
     * Records a notice of the tax office for an obligation with `assessment` of a closed fiscal year, like the notice of
     * the corporate income tax of its tax return: the api posts what it assesses beyond the books or below them on the
     * day of the notice.
     * @param fiscalYearId - The id of the closed fiscal year.
     * @param conformance - The name of the conformance asking for the obligation.
     * @param name - What it is, like `tax-return`.
     * @param data - The day of the notice, and what it assesses by the form `assessment` of the obligation.
     * @returns The obligation, with the notice among its `assessments` where it changed the books.
     */
    async recordObligationAssessment(
        fiscalYearId: string,
        conformance: string,
        name: string,
        data: BookkeepingObligationAssessmentDataModel
    ): Promise<BookkeepingObligationModel> {
        const url: string = this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.assessments);
        return await firstValueFrom(this.http.post<BookkeepingObligationModel>(url, data));
    }

    /**
     * Deletes the notice of the tax office of a day recorded for an obligation of a closed fiscal year that posted
     * nothing, as it assessed what the books hold. One that posted an entry is taken back by reversing the entry.
     * @param fiscalYearId - The id of the closed fiscal year.
     * @param conformance - The name of the conformance asking for the obligation.
     * @param name - What it is, like `tax-return`.
     * @param assessedOn - The day of the notice, at midnight UTC.
     * @param number - Its number among the notices of its day.
     * @returns The obligation, with the notices left in its `assessments`.
     */
    async deleteObligationAssessment(
        fiscalYearId: string,
        conformance: string,
        name: string,
        assessedOn: Date,
        number: number
    ): Promise<BookkeepingObligationModel> {
        const url: string = this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.assessments);
        return await firstValueFrom(this.http.delete<BookkeepingObligationModel>(
            `${url}/${BookkeepingDayUtilities.getQueryValue(assessedOn)}`,
            { params: { number } }
        ));
    }

    /**
     * Uploads the document of a notice of the tax office for an obligation with `assessment`, like its pdf or the scan
     * of a page, which the api archives unchanged for as long as the conformance of the obligation keeps it. It belongs
     * to the notice by its day, before or after the notice is recorded.
     * @param fiscalYearId - The id of the closed fiscal year.
     * @param conformance - The name of the conformance asking for the obligation.
     * @param name - What it is, like `tax-return`.
     * @param file - The document.
     * @param assessedOn - The day of the notice, at midnight UTC.
     * @returns The obligation, with the document among its `assessmentDocuments`.
     */
    async createAssessmentDocument(
        fiscalYearId: string,
        conformance: string,
        name: string,
        file: File,
        assessedOn: Date
    ): Promise<BookkeepingObligationModel> {
        const form: FormData = new FormData();
        form.append('file', file, file.name);
        form.append('assessedOn', assessedOn.toISOString());
        const url: string = this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.assessmentDocuments);
        return await firstValueFrom(this.http.post<BookkeepingObligationModel>(url, form));
    }

    /**
     * Loads the file of a document of a notice of the tax office.
     * @param id - The id of the document.
     * @param fallbackName - The name to save it under when the api names none, like the name it was uploaded with.
     * @returns The file.
     */
    async resolveAssessmentDocumentFile(id: string, fallbackName: string): Promise<BookkeepingFile> {
        const url: string = this.resolveUrl(this.config.paths.assessmentDocuments, id, this.config.paths.assessmentDocumentFile);
        return await this.resolveFile(url, {}, fallbackName);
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
     * Uploads a receipt of an entry with no expense or invoice behind it, like the notice of the tax office a payment of
     * a tax pays, which the api archives unchanged. Rejects with the error of the request when the api refuses it.
     * @param entryId - The id of the entry.
     * @param file - The receipt.
     * @param isDeliveryProof - Whether it proves that goods sold abroad arrived or left.
     * @returns The entry, with its receipts.
     */
    async createEntryReceipt(entryId: string, file: File, isDeliveryProof: boolean = false): Promise<JournalEntryDetailsModel> {
        const form: FormData = new FormData();
        form.append('file', file, file.name);
        if (isDeliveryProof) {
            form.append('isDeliveryProof', 'true');
        }
        const url: string = this.resolveUrl(this.config.paths.entries, entryId, this.config.paths.entryReceipts);
        return BookkeepingJsonUtilities.toEntryDetails(await firstValueFrom(this.http.post<JournalEntryDetailsModel>(url, form)));
    }

    /**
     * Links a receipt the api keeps to an entry, once, and says what it is to it, like the proof of a delivery. Also for a
     * receipt the entry has already.
     * @param entryId - The id of the entry.
     * @param receiptId - The id of the receipt.
     * @param link - What the receipt is to the entry.
     * @returns The entry, with its receipts.
     */
    async linkEntryReceipt(entryId: string, receiptId: string, link: JournalEntryReceiptLinkInputModel = {}): Promise<JournalEntryDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.entries, entryId, `${this.config.paths.entryReceipts}/${receiptId}`);
        return BookkeepingJsonUtilities.toEntryDetails(await firstValueFrom(this.http.put<JournalEntryDetailsModel>(url, link)));
    }

    /**
     * Removes a receipt from an entry, like one uploaded for the wrong entry, unless its fiscal year was closed with it. The
     * receipt stays archived.
     * @param entryId - The id of the entry.
     * @param receiptId - The id of the receipt.
     * @returns The entry, with its receipts.
     */
    async removeEntryReceipt(entryId: string, receiptId: string): Promise<JournalEntryDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.entries, entryId, `${this.config.paths.entryReceipts}/${receiptId}`);
        return BookkeepingJsonUtilities.toEntryDetails(await firstValueFrom(this.http.delete<JournalEntryDetailsModel>(url)));
    }

    /**
     * Loads the file of any receipt, of an expense or of an entry.
     * @param id - The id of the receipt.
     * @param fallbackName - The name to save it under when the api names none, like the name it was uploaded with.
     * @returns The file.
     */
    async resolveBookkeepingReceiptFile(id: string, fallbackName: string): Promise<BookkeepingFile> {
        return await this.resolveFile(
            this.resolveUrl(this.config.paths.entryReceipts, id, this.config.paths.receiptFile),
            {},
            fallbackName
        );
    }

    /**
     * Downloads the document of what posted an entry.
     * @param document - The document, as the BookkeepingSourceDocumentService resolved it.
     * @returns The file, named as the api names it, or after the document.
     */
    async resolveSourceDocumentFile(document: BookkeepingSourceDocument): Promise<BookkeepingFile> {
        return await this.resolveFile(document.url, {}, document.name);
    }

    /**
     * Loads a page of the journal: the entries with their lines. Rejects with the error of the request when the api
     * refuses the query, like for an account the books don't have.
     * @param query - The page, and the fiscal year, the days and the account to filter by, the days at midnight UTC,
     * and the order, `DESC` for the latest entry first.
     * @returns The entries of the page, by posting day and number, how many there are on all pages together, and the
     * debits and the credits of all of them, only of their lines on the account of the query when it names one.
     */
    async resolveEntries(query: JournalEntryQueryModel): Promise<JournalEntryPageModel> {
        const { page, limit, fiscalYearId, from, until, accountId, order } = query;
        const params: BookkeepingParams = {
            page: String(page),
            limit: String(limit),
            ...fiscalYearId == undefined ? {} : { fiscalYearId },
            ...from == undefined ? {} : { from: BookkeepingDayUtilities.getQueryValue(from) },
            ...until == undefined ? {} : { until: BookkeepingDayUtilities.getQueryValue(until) },
            ...accountId == undefined ? {} : { accountId },
            ...order == undefined ? {} : { order }
        };
        const entries: JournalEntryPageModel = await firstValueFrom(
            this.http.get<JournalEntryPageModel>(this.resolveUrl(this.config.paths.entries), { params })
        );
        return { ...entries, items: entries.items.map(entry => BookkeepingJsonUtilities.toEntryDetails(entry)) };
    }

    /**
     * Loads an entry of the journal with its lines. Rejects with the error of the request when the api refuses it, like for
     * one the books don't have.
     * @param id - The id of the entry.
     * @returns The entry.
     */
    async resolveEntry(id: string): Promise<JournalEntryDetailsModel> {
        return BookkeepingJsonUtilities.toEntryDetails(
            await firstValueFrom(this.http.get<JournalEntryDetailsModel>(this.resolveUrl(this.config.paths.entries, id)))
        );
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
     * Loads the revenue, the expenses and the result of each month of a fiscal year, and of the whole year. The api
     * answers them with `monthlyResultsRoute` of its bookkeeping controller, from zibri 3.5 on.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns The months, the first first, and their sums.
     */
    async resolveMonthlyResults(fiscalYearId: string): Promise<BookkeepingMonthlyResultsModel> {
        const results: BookkeepingMonthlyResultsModel = await firstValueFrom(this.http.get<BookkeepingMonthlyResultsModel>(
            this.resolveUrl(this.config.paths.monthlyResults),
            { params: { fiscalYearId } }
        ));
        return BookkeepingJsonUtilities.toMonthlyResults(results);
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
     * @param query - The page, a text to find in the document number or the name of the supplier, the texts the
     * document number and the name of the supplier each contain, and the id of the supplier of the app whose expenses
     * alone to load.
     * @returns The expenses of the page, and how many there are on all pages together.
     */
    async resolveExpenses(query: ExpenseQueryModel): Promise<PaginationResult<ExpenseModel>> {
        const { page, limit, search, documentNumber, supplierName, supplierId } = query;
        const params: BookkeepingParams = {
            page: String(page),
            limit: String(limit),
            ...search == undefined ? {} : { search },
            ...documentNumber == undefined ? {} : { documentNumber },
            ...supplierName == undefined ? {} : { supplierName },
            ...supplierId == undefined ? {} : { supplierId }
        };
        const expenses: PaginationResult<ExpenseModel> = await firstValueFrom(
            this.http.get<PaginationResult<ExpenseModel>>(this.resolveUrl(this.config.paths.expenses), { params })
        );
        return { ...expenses, items: expenses.items.map(expense => BookkeepingJsonUtilities.toExpense(expense)) };
    }

    /**
     * Loads an expense. Rejects with the error of the request when the api refuses it, like for one the books don't
     * have.
     * @param id - The id of the expense.
     * @returns The expense.
     */
    async resolveExpense(id: string): Promise<ExpenseModel> {
        return BookkeepingJsonUtilities.toExpense(
            await firstValueFrom(this.http.get<ExpenseModel>(this.resolveUrl(this.config.paths.expenses, id)))
        );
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
     * Assigns an expense to a supplier of the app, like a row of its own supplier table, or to none. Unlike the supplier
     * its document names, this changes a recorded expense as well, and nothing that was posted. Rejects with the error
     * of the request when the api refuses it, like when the app hasn't turned the route on.
     * @param id - The id of the expense.
     * @param supplierId - The id of the supplier of the app, or null for none.
     * @returns The expense, with the supplier assigned.
     */
    async assignExpenseSupplier(id: string, supplierId: string | null): Promise<ExpenseModel> {
        const url: string = this.resolveUrl(this.config.paths.expenses, id, this.config.paths.supplier);
        const assignment: ExpenseSupplierAssignmentModel = { supplierId };
        return BookkeepingJsonUtilities.toExpense(await firstValueFrom(this.http.put<ExpenseModel>(url, assignment)));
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
     * Reads what the expense of an e-invoice would state, from its xml or a pdf that carries it, without keeping the
     * file: a route of zibri the app turns on. It answers 415 for a file that carries no e-invoice, like a scan, and 400
     * for an e-invoice an expense cannot state, like a credit note.
     * @param file - The file the user chose as the receipt.
     * @returns The expense of the e-invoice, with its days as Date, and the invoice as read.
     */
    async resolveReceiptProposal(file: File): Promise<ExpenseReceiptProposalModel> {
        const form: FormData = new FormData();
        form.append('file', file, file.name);
        const url: string = this.resolveUrl(this.config.paths.receipts, this.config.paths.receiptProposal);
        const proposal: ExpenseReceiptProposalModel = await firstValueFrom(this.http.post<ExpenseReceiptProposalModel>(url, form));
        return {
            ...proposal,
            documentDate: new Date(proposal.documentDate),
            // eslint-disable-next-line unicorn/no-null -- the api answers null for an invoice without a due date
            dueDate: proposal.dueDate == undefined ? null : new Date(proposal.dueDate),
            // eslint-disable-next-line unicorn/no-null -- the api answers null for an invoice that doesn't say when it was done
            performanceStart: proposal.performanceStart == undefined ? null : new Date(proposal.performanceStart),
            // eslint-disable-next-line unicorn/no-null -- as the first day
            performanceEnd: proposal.performanceEnd == undefined ? null : new Date(proposal.performanceEnd)
        };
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

    /**
     * Loads a page of the fixed assets, the latest acquired first, each with what it depreciated through the last month
     * that ended.
     * @param page - The page, from 1.
     * @param limit - How many assets a page has.
     * @returns The assets of the page, and how many there are on all pages together.
     */
    async resolveFixedAssets(page: number, limit: number): Promise<PaginationResult<FixedAssetDetailsModel>> {
        const params: BookkeepingParams = { page: String(page), limit: String(limit) };
        const assets: PaginationResult<FixedAssetDetailsModel> = await firstValueFrom(
            this.http.get<PaginationResult<FixedAssetDetailsModel>>(this.resolveUrl(this.config.paths.fixedAssets), { params })
        );
        return { ...assets, items: assets.items.map(asset => BookkeepingJsonUtilities.toFixedAsset(asset)) };
    }

    /**
     * Loads a fixed asset. Rejects with the error of the request when the api refuses it, like for one the books don't
     * have.
     * @param id - The id of the asset.
     * @returns The asset.
     */
    async resolveFixedAsset(id: string): Promise<FixedAssetDetailsModel> {
        return BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.get<FixedAssetDetailsModel>(this.resolveUrl(this.config.paths.fixedAssets, id)))
        );
    }

    /**
     * Loads the months a fixed asset depreciates in, each with what it depreciates in it and its book value at its end.
     * @param id - The id of the asset.
     * @returns The months, the earliest first.
     */
    async resolveFixedAssetSchedule(id: string): Promise<FixedAssetDepreciationMonthModel[]> {
        const url: string = this.resolveUrl(this.config.paths.fixedAssets, id, this.config.paths.schedule);
        const months: FixedAssetDepreciationMonthModel[] = await firstValueFrom(this.http.get<FixedAssetDepreciationMonthModel[]>(url));
        return months.map(month => ({ ...month, day: new Date(month.day) }));
    }

    /**
     * Loads a fixed asset prefilled from a recorded expense on an asset account: the name of its supplier and its
     * document number, its day, and the cost its entry posted on the account. Rejects with the error of the request when
     * the api refuses it, like for an expense on another account.
     * @param expenseId - The id of the expense.
     * @returns The asset, without its useful life.
     */
    async resolveFixedAssetProposal(expenseId: string): Promise<FixedAssetProposalModel> {
        const url: string = this.resolveUrl(this.config.paths.fixedAssets, this.config.paths.fixedAssetProposal);
        const proposal: FixedAssetProposalModel = await firstValueFrom(
            this.http.get<FixedAssetProposalModel>(url, { params: { expenseId } })
        );
        return { ...proposal, acquisitionDate: new Date(proposal.acquisitionDate) };
    }

    /**
     * Records a fixed asset, which posts the months it already depreciated. Rejects with the error of the request when
     * the api refuses it, like without the depreciation account of the posting rules.
     * @param asset - The asset, with its day at midnight UTC and its cost as a decimal string.
     * @returns The asset recorded.
     */
    async createFixedAsset(asset: FixedAssetInputModel): Promise<FixedAssetDetailsModel> {
        const created: FixedAssetDetailsModel = BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.post<FixedAssetDetailsModel>(this.resolveUrl(this.config.paths.fixedAssets), asset))
        );
        this.lastPostingSignal.set(created);
        return created;
    }

    /**
     * Corrects a fixed asset by the one that replaces it, which posts every month it changes anew. Rejects with the error
     * of the request when the api refuses it, like for a month of a closed fiscal year.
     * @param id - The id of the asset to correct.
     * @param asset - The asset that replaces it.
     * @returns The asset recorded in its place.
     */
    async correctFixedAsset(id: string, asset: FixedAssetInputModel): Promise<FixedAssetDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.fixedAssets, id, this.config.paths.correction);
        const correction: FixedAssetDetailsModel = BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.post<FixedAssetDetailsModel>(url, asset))
        );
        this.lastPostingSignal.set(correction);
        return correction;
    }

    /**
     * Disposes of a fixed asset on the day it was sold or scrapped, which posts its book value left. Rejects with the
     * error of the request when the api refuses it, like for one disposed of already.
     * @param id - The id of the asset.
     * @param disposal - The day, at midnight UTC.
     * @returns The asset disposed of.
     */
    async disposeFixedAsset(id: string, disposal: FixedAssetDisposalModel): Promise<FixedAssetDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.fixedAssets, id, this.config.paths.disposal);
        const disposed: FixedAssetDetailsModel = BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.post<FixedAssetDetailsModel>(url, disposal))
        );
        this.lastPostingSignal.set(disposed);
        return disposed;
    }

    /**
     * Undoes the disposal of a fixed asset, which reverses the entry the api posted for it. Rejects with the error of the
     * request when the api refuses it, like for one of a closed fiscal year.
     * @param id - The id of the asset.
     * @returns The asset, in use again.
     */
    async cancelFixedAssetDisposal(id: string): Promise<FixedAssetDetailsModel> {
        const { fixedAssets, disposal, cancellation } = this.config.paths;
        const asset: FixedAssetDetailsModel = BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.post<FixedAssetDetailsModel>(this.resolveUrl(fixedAssets, id, `${disposal}/${cancellation}`), {}))
        );
        this.lastPostingSignal.set(asset);
        return asset;
    }

    /**
     * Loads the write-downs and write-ups of a fixed asset, those undone and those of the assets it corrects included.
     * @param id - The id of the asset.
     * @returns The write-downs and write-ups.
     */
    async resolveFixedAssetValueChanges(id: string): Promise<FixedAssetValueChangeModel[]> {
        const url: string = this.resolveUrl(this.config.paths.fixedAssets, id, this.config.paths.valueChanges);
        const changes: FixedAssetValueChangeModel[] = await firstValueFrom(this.http.get<FixedAssetValueChangeModel[]>(url));
        return changes.map(change => BookkeepingJsonUtilities.toFixedAssetValueChange(change));
    }

    /**
     * Writes a fixed asset down or up, which posts it unless an entry did already, and every month after it anew. Rejects
     * with the error of the request when the api refuses it, like for one by more than the asset is worth.
     * @param id - The id of the asset.
     * @param change - What it is written down or up by, on a day at midnight UTC or with the entry that posted it.
     * @returns The asset.
     */
    async createFixedAssetValueChange(id: string, change: FixedAssetValueChangeInputModel): Promise<FixedAssetDetailsModel> {
        const url: string = this.resolveUrl(this.config.paths.fixedAssets, id, this.config.paths.valueChanges);
        const asset: FixedAssetDetailsModel = BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.post<FixedAssetDetailsModel>(url, change))
        );
        this.lastPostingSignal.set(asset);
        return asset;
    }

    /**
     * Undoes a write-down or a write-up of a fixed asset, which reverses the entry the api posted for it. Rejects with the
     * error of the request when the api refuses it, like for one of a closed fiscal year.
     * @param id - The id of the asset.
     * @param changeId - The id of the write-down or the write-up.
     * @returns The asset.
     */
    async cancelFixedAssetValueChange(id: string, changeId: string): Promise<FixedAssetDetailsModel> {
        const { fixedAssets, valueChanges, cancellation } = this.config.paths;
        const url: string = this.resolveUrl(fixedAssets, id, `${valueChanges}/${encodeURIComponent(changeId)}/${cancellation}`);
        const asset: FixedAssetDetailsModel = BookkeepingJsonUtilities.toFixedAsset(
            await firstValueFrom(this.http.post<FixedAssetDetailsModel>(url, {}))
        );
        this.lastPostingSignal.set(asset);
        return asset;
    }

    /**
     * Resolves the url of the fixed assets, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveFixedAssetsUrl(): string {
        return this.resolveUrl(this.config.paths.fixedAssets);
    }

    /**
     * Resolves the url of the fiscal years, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveFiscalYearsUrl(): string {
        return this.resolveUrl(this.config.paths.fiscalYears);
    }

    /**
     * Resolves the url of the expenses, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveExpensesUrl(): string {
        return this.resolveUrl(this.config.paths.expenses);
    }

    /**
     * Resolves the url of the entries, like the baseUrl of an EntityService of them.
     * @returns The url.
     */
    resolveEntriesUrl(): string {
        return this.resolveUrl(this.config.paths.entries);
    }

    // asks the api for the obligations with actions, and forgets the request when it fails, so it is asked again.
    private async requestObligationKinds(): Promise<BookkeepingObligationKindModel[]> {
        try {
            return await firstValueFrom(
                this.http.get<BookkeepingObligationKindModel[]>(this.resolveUrl(this.config.paths.obligationKinds))
            );
        }
        catch (error) {
            this.obligationKinds = undefined;
            throw error;
        }
    }

    // asks the api for the accounts, and forgets the load once it ended, whichever way.
    private async loadAccounts(): Promise<BookkeepingAccountModel[]> {
        try {
            const accounts: BookkeepingAccountModel[] = await firstValueFrom(
                this.http.get<BookkeepingAccountModel[]>(this.resolveUrl(this.config.paths.accounts))
            );
            return accounts.map(account => BookkeepingJsonUtilities.toAccount(account));
        }
        finally {
            this.accountsLoad = undefined;
        }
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

    // undefined for a route the api didn't turn on
    // path is that of the invoices or of the entries.
    private async answerVatNumber(path: string, saleId: string, answer: VatSaleNumberAnswerModel): Promise<VatSaleNumberModel> {
        const url: string = this.resolveUrl(path, saleId, this.config.paths.vatNumber);
        const number: VatSaleNumberModel = BookkeepingJsonUtilities.toVatSaleNumber(
            await firstValueFrom(this.http.put<VatSaleNumberModel>(url, answer))
        );
        this.lastPostingSignal.set(number);
        return number;
    }

    private async find<T>(path: string, params: BookkeepingParams = {}): Promise<T | undefined> {
        try {
            return await firstValueFrom(this.http.get<T>(this.resolveUrl(path), { params }));
        }
        catch (error) {
            if (error instanceof HttpErrorResponse && error.status === 404) {
                return undefined;
            }
            throw error;
        }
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

    private resolveFulfillmentUrl(fiscalYearId: string, conformance: string, name: string): string {
        return this.resolveObligationUrl(fiscalYearId, conformance, name, this.config.paths.fulfillment);
    }

    private resolveObligationUrl(fiscalYearId: string, conformance: string, name: string, path: string): string {
        const subPath: string = `${this.config.paths.obligations}/${encodeURIComponent(conformance)}/${encodeURIComponent(name)}/${path}`;
        return this.resolveUrl(this.config.paths.fiscalYears, fiscalYearId, subPath);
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