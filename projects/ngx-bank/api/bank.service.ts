import { HttpClient, HttpErrorResponse, HttpResponse, HttpStatusCode } from '@angular/common/http';
import { inject, Service, Signal, signal, WritableSignal } from '@angular/core';
import { ApprovalRequestService } from '@service-soft/ngx-approval-requests/api';
import { firstValueFrom } from 'rxjs';
import { ApprovalRequestDetailsModel, BankAccountChangeModel, BankAccountModel, BankMatchInputModel, BankMatchModel, BankMatchTargetType, BankStatementImportModel, BankStatementModel, BankTransactionDetailsModel, BankTransactionQueryModel, BankTransactionSuggestionModel, BookkeepingAccountModel, ExpenseModel, InvoiceModel, InvoiceType, NewBankAccountModel, PaginationResult, VatPaymentQuestionModel } from 'zibri-contract';

import { BankConfig } from './bank-config.model';
import { BANK_CONFIG } from './bank-config.provider';
import { BankDayUtilities } from './bank-day.utilities';
import { BankFile } from './bank-file.model';
import { BankFileUtilities } from './bank-file.utilities';
import { BankJsonUtilities } from './bank-json.utilities';
import { BankMatchConversion } from './bank-match-conversion.model';
import { BankMatchPayment } from './bank-match-payment.model';
import { BankMatchTargetOption } from './bank-match-target-option.model';
import { BankMatchTarget } from './bank-match-target.model';
import { BankMatchUtilities } from './bank-match.utilities';
import { BankStatementsQuery } from './bank-statements-query.model';

/**
 * The query of a request.
 */
type BankParams = Record<string, string | number | boolean | readonly string[]>;

/**
 * The urls of the config the requests are sent below.
 */
type BankUrl = 'baseUrl' | 'invoicingUrl' | 'bookkeepingUrl';

/**
 * The most rows a page of the api holds, which the lists that load every page ask for.
 */
const MAX_LIMIT: number = 100;

/**
 * How many invoices or expenses a search offers to match with: a user who doesn't find one types more of it.
 */
const TARGET_LIMIT: number = 20;

// what each url is for, which the error without it names.
const URL_PURPOSES: Record<BankUrl, string> = {
    baseUrl: 'the bank routes of your api',
    invoicingUrl: 'the invoicing routes of your api to match with invoices',
    bookkeepingUrl: 'the bookkeeping routes of your api to match with expenses and accounts of the books'
};

/**
 * Sends the requests of the bank routes at the baseUrl of provideBankConfig, like `GET /transactions` for a page of the
 * transactions, `POST /statements` to import a CAMT.053 file and `GET /transactions/:id/suggestions` for the matches
 * suggested for a transaction. A match of the user is proposed as an approval request through the
 * ApprovalRequestService of ngx-approval-requests, with a target found at the invoicingUrl or the bookkeepingUrl. It
 * answers the models of zibri-contract, with their dates as Date. It needs HttpClient, from provideHttpClient.
 */
@Service()
export class BankService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: BankConfig = inject(BANK_CONFIG);

    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    private readonly revisionSignal: WritableSignal<number> = signal(0);

    /**
     * Counts what this service changed: added accounts, imported statements, reversed, suggested and proposed matches.
     * Read it in the params of a resource of the bank, which then loads again after every change of the app, like the
     * transactions do.
     */
    readonly revision: Signal<number> = this.revisionSignal.asReadonly();

    /**
     * Loads the bank accounts.
     * @returns Every account, by name.
     */
    async resolveAccounts(): Promise<BankAccountModel[]> {
        const accounts: BankAccountModel[] = await firstValueFrom(
            this.http.get<BankAccountModel[]>(this.resolveUrl('baseUrl', this.config.paths.accounts))
        );
        return accounts.map(account => BankJsonUtilities.toAccount(account));
    }

    /**
     * Resolves the url of the bank accounts, which the BankAccountService of the accounts view reads them at.
     * @returns The url, like 'https://api.example.com/bank/accounts'.
     */
    resolveAccountsUrl(): string {
        return this.resolveUrl('baseUrl', this.config.paths.accounts);
    }

    /**
     * Adds a bank account. Rejects with the error of the request when the api refuses it, like for an IBAN the tenant
     * has an account of already.
     * @param account - The account.
     * @returns The account added, with its IBAN as the api stores it.
     */
    async createAccount(account: NewBankAccountModel): Promise<BankAccountModel> {
        const created: BankAccountModel = await firstValueFrom(
            this.http.post<BankAccountModel>(this.resolveUrl('baseUrl', this.config.paths.accounts), account)
        );
        this.revisionSignal.update(revision => revision + 1);
        return BankJsonUtilities.toAccount(created);
    }

    /**
     * Changes a bank account, like closing it with the time it was closed, or opening it again with null. The other
     * views load again with it.
     * @param id - The id of the account.
     * @param change - What changes, each property unchanged when absent.
     * @returns The account as the api saved it.
     */
    async updateAccount(id: string, change: BankAccountChangeModel): Promise<BankAccountModel> {
        const updated: BankAccountModel = await firstValueFrom(
            this.http.patch<BankAccountModel>(`${this.resolveUrl('baseUrl', this.config.paths.accounts)}/${id}`, change)
        );
        this.revisionSignal.update(revision => revision + 1);
        return BankJsonUtilities.toAccount(updated);
    }

    /**
     * Resolves the url of the statements, which the BankStatementService of the statements view reads them at.
     * @returns The url, like 'https://api.example.com/bank/statements'.
     */
    resolveStatementsUrl(): string {
        return this.resolveUrl('baseUrl', this.config.paths.statements);
    }

    /**
     * Loads the file a statement was imported from.
     * @param id - The id of the statement.
     * @param fallbackName - The name of the file for an api whose name the browser hides, like the one it was imported as.
     * @returns The file, named as the api names it.
     */
    async resolveStatementFile(id: string, fallbackName: string): Promise<BankFile> {
        const url: string = this.resolveUrl('baseUrl', this.config.paths.statements, id, this.config.paths.statementFile);
        const response: HttpResponse<Blob> = await firstValueFrom(this.http.get(url, { responseType: 'blob', observe: 'response' }));
        // a browser hides the header of another origin that didn't expose it
        const name: string = BankFileUtilities.findFileName(response.headers.get('content-disposition')) ?? fallbackName;
        return { name, content: response.body ?? new Blob() };
    }

    /**
     * Resolves the url of the transactions, which the BankStatementTransactionService of the dialog of a statement reads
     * them at.
     * @returns The url, like 'https://api.example.com/bank/transactions'.
     */
    resolveTransactionsUrl(): string {
        return this.resolveUrl('baseUrl', this.config.paths.transactions);
    }

    /**
     * Imports the statements of a CAMT.053 file, sent as the part `file` of a multipart body. Rejects with the error of
     * the request when the api refuses the file, like for a statement of an IBAN the tenant has no account of, or one
     * that doesn't continue the statement before it.
     * @param file - The file.
     * @returns The statements stored, and how many statements and transactions were stored and skipped.
     */
    async importStatements(file: File): Promise<BankStatementImportModel> {
        const body: FormData = new FormData();
        body.append('file', file, file.name);
        const result: BankStatementImportModel = BankJsonUtilities.toImport(
            await firstValueFrom(this.http.post<BankStatementImportModel>(this.resolveUrl('baseUrl', this.config.paths.statements), body))
        );
        this.revisionSignal.update(revision => revision + 1);
        return result;
    }

    /**
     * Loads a page of the statements, the latest period first.
     * @param query - The page, and the account to filter by.
     * @returns The statements of the page, and how many there are on all pages together.
     */
    async resolveStatements(query: BankStatementsQuery): Promise<PaginationResult<BankStatementModel>> {
        const params: BankParams = {
            page: query.page,
            limit: query.limit,
            ...query.accountId == undefined ? {} : { accountId: query.accountId }
        };
        const page: PaginationResult<BankStatementModel> = await firstValueFrom(
            this.http.get<PaginationResult<BankStatementModel>>(this.resolveUrl('baseUrl', this.config.paths.statements), { params })
        );
        return { ...page, items: page.items.map(statement => BankJsonUtilities.toStatement(statement)) };
    }

    /**
     * Loads a page of the transactions, the latest booking first, each with what of it its matches leave open.
     * Rejects with the error of the request when the api refuses the query, like for an until before the from.
     * @param query - The page, and the account, the statement, the days, and the status and whether a match awaits an
     * approval, or the match statuses, to filter by, the days at midnight UTC. `matchStatus: [OPEN]` are the
     * transactions a person still has to match.
     * @returns The transactions of the page, and how many there are on all pages together.
     */
    async resolveTransactions(query: BankTransactionQueryModel): Promise<PaginationResult<BankTransactionDetailsModel>> {
        const { page, limit, accountId, statementId, from, until, status, awaitingApproval, matchStatus } = query;
        const params: BankParams = {
            page,
            limit,
            ...accountId == undefined ? {} : { accountId },
            ...statementId == undefined ? {} : { statementId },
            ...from == undefined ? {} : { from: BankDayUtilities.getQueryValue(from) },
            ...until == undefined ? {} : { until: BankDayUtilities.getQueryValue(until) },
            ...status == undefined ? {} : { status },
            ...awaitingApproval == undefined ? {} : { awaitingApproval },
            ...matchStatus == undefined ? {} : { matchStatus }
        };
        const url: string = this.resolveUrl('baseUrl', this.config.paths.transactions);
        const transactions: PaginationResult<BankTransactionDetailsModel> = await firstValueFrom(
            this.http.get<PaginationResult<BankTransactionDetailsModel>>(url, { params })
        );
        return { ...transactions, items: transactions.items.map(details => BankJsonUtilities.toTransactionDetails(details)) };
    }

    /**
     * Loads the matches of a transaction, reversals included.
     * @param transactionId - The id of the transaction.
     * @returns Every match, the latest confirmed first.
     */
    async resolveMatches(transactionId: string): Promise<BankMatchModel[]> {
        return await this.resolveAllPages(async page => {
            const params: BankParams = { page, limit: MAX_LIMIT, transactionId };
            const matches: PaginationResult<BankMatchModel> = await firstValueFrom(
                this.http.get<PaginationResult<BankMatchModel>>(this.resolveUrl('baseUrl', this.config.paths.matches), { params })
            );
            return { ...matches, items: matches.items.map(match => BankJsonUtilities.toMatch(match)) };
        });
    }

    /**
     * Loads matches by their ids, like those that posted the entries of a page of a journal.
     * @param ids - The ids of the matches.
     * @returns Each match the api has, the latest confirmed first, and none for no ids.
     */
    async resolveMatchesById(ids: string[]): Promise<BankMatchModel[]> {
        // without ids the api would answer every match
        if (!ids.length) {
            return [];
        }
        return await this.resolveAllPages(async page => {
            const params: BankParams = { page, limit: MAX_LIMIT, ids };
            const matches: PaginationResult<BankMatchModel> = await firstValueFrom(
                this.http.get<PaginationResult<BankMatchModel>>(this.resolveUrl('baseUrl', this.config.paths.matches), { params })
            );
            return { ...matches, items: matches.items.map(match => BankJsonUtilities.toMatch(match)) };
        });
    }

    /**
     * Reverses a match: the api records a match of the negative amount, and what it matched is open again. Rejects
     * with the error of the request when the api refuses it, like for a match reversed already.
     * @param id - The id of the match.
     * @returns The match reversing it.
     */
    async reverseMatch(id: string): Promise<BankMatchModel> {
        const url: string = this.resolveUrl('baseUrl', this.config.paths.matches, id, this.config.paths.reversal);
        const reversal: BankMatchModel = BankJsonUtilities.toMatch(await firstValueFrom(this.http.post<BankMatchModel>(url, {})));
        this.revisionSignal.update(revision => revision + 1);
        return reversal;
    }

    /**
     * Has the api suggest matches again for every transaction that is not matched in full, like once the invoice of a
     * payment was created after its statement was imported.
     * @returns The approval requests it proposed.
     */
    async suggestMatches(): Promise<ApprovalRequestDetailsModel[]> {
        const proposed: ApprovalRequestDetailsModel[] = await firstValueFrom(
            this.http.post<ApprovalRequestDetailsModel[]>(this.resolveUrl('baseUrl', this.config.paths.suggestions), {})
        );
        this.revisionSignal.update(revision => revision + 1);
        return proposed;
    }

    /**
     * Loads the matches suggested for a transaction that wait for a decision, each with the id of its approval request,
     * which ngx-approval-requests approves or rejects it by.
     * @param transactionId - The id of the transaction.
     * @returns The suggestions, the most confident first.
     */
    async resolveSuggestions(transactionId: string): Promise<BankTransactionSuggestionModel[]> {
        const url: string = this.resolveUrl(
            'baseUrl',
            this.config.paths.transactions,
            transactionId,
            this.config.paths.transactionSuggestions
        );
        return await firstValueFrom(this.http.get<BankTransactionSuggestionModel[]>(url));
    }

    /**
     * Proposes a match of the user as an approval request of the match action, which a person who confirms matches
     * approves. Rejects with the error of the request when the api refuses it, like for a target the transaction can't
     * be matched with.
     * @param input - The transaction, the target and the amount.
     * @param reason - Why the user proposes it, for the reviewer, or undefined.
     * @returns The request proposed.
     */
    async proposeMatch(input: BankMatchInputModel, reason: string | undefined): Promise<ApprovalRequestDetailsModel> {
        const proposed: ApprovalRequestDetailsModel = await this.approvalRequestService.propose({
            action: this.config.matchAction,
            input,
            reason
        });
        this.revisionSignal.update(revision => revision + 1);
        return proposed;
    }

    /**
     * Finds what a user can match a transaction with by hand: the issued invoices with something open, the expenses, or
     * the open accounts of the books, whose number or name contains the search. The invoices come with the credit notes
     * that have something left to pay back.
     * @param type - The type of the target.
     * @param search - What the user typed, empty for the first ones.
     * @param received - Whether the transaction is money received, which only leaves the invoices paid that way: the
     * ones the user issued, and credit notes of self-billed ones. Every one for undefined.
     * @returns The targets, each with its number and the name of whom it is of.
     */
    async findTargets(type: BankMatchTargetType, search: string, received?: boolean): Promise<BankMatchTargetOption[]> {
        switch (type) {
            case BankMatchTargetType.INVOICE: {
                return (await Promise.all([InvoiceType.INVOICE, InvoiceType.CREDIT_NOTE]
                    .map(async invoiceType => await this.findInvoices(invoiceType, search, received)))).flat();
            }
            case BankMatchTargetType.EXPENSE: {
                return await this.findExpenses(search);
            }
            case BankMatchTargetType.ACCOUNT: {
                return await this.findBookkeepingAccounts(search);
            }
        }
    }

    /**
     * Finds what a payment pays of an expense in another currency, which a match with it says.
     * @param payment - The payment.
     * @param expenseId - The id of the expense.
     * @returns The currency of the expense, its rate, and the amount as far as it is known, or undefined for an expense in
     * the currency of the payment.
     */
    async findConversion(payment: BankMatchPayment, expenseId: string): Promise<BankMatchConversion | undefined> {
        const url: string = this.resolveUrl('bookkeepingUrl', this.config.paths.expenses, expenseId);
        return BankMatchUtilities.resolveConversion(payment, await firstValueFrom(this.http.get<ExpenseModel>(url)));
    }

    /**
     * Finds what to ask about the VAT of a payment before it is matched with an account of the books.
     * @param accountId - The id of the account.
     * @param transactionId - The id of the transaction.
     * @returns The question with its answers, or undefined for an api that asks none.
     */
    async findVatPaymentQuestion(accountId: string, transactionId: string): Promise<VatPaymentQuestionModel | undefined> {
        const url: string = this.resolveUrl('bookkeepingUrl', this.config.paths.vatPaymentQuestion);
        try {
            return await firstValueFrom(this.http.get<VatPaymentQuestionModel>(url, { params: { accountId, transactionId } }));
        }
        catch (error) {
            // an api that didn't turn its routes of the VAT on asks nothing
            if (error instanceof HttpErrorResponse && error.status === HttpStatusCode.NotFound) {
                return undefined;
            }
            throw error;
        }
    }

    /**
     * Resolves what the targets of matches are called, as findTargets calls them, each target once, like the invoice of
     * a match and of its reversal.
     * @param matches - The matches.
     * @returns What each target is called, by its id. A target whose request failed, like one the api has no more, is
     * left out, the others are named all the same.
     */
    async resolveTargetNames(matches: BankMatchModel[]): Promise<Map<string, string>> {
        const targets: Map<string, BankMatchTarget> = await this.resolveTargets(matches);
        return new Map([...targets].map(([id, target]) => [id, target.name]));
    }

    /**
     * Resolves the targets of matches as they are now, each target once, like the invoice of a match and of its
     * reversal: what each is called, as findTargets calls it, and where its document is.
     * @param matches - The matches.
     * @returns Each target, by its id. A target whose request failed, like one the api has no more, is left out, the
     * others are resolved all the same.
     */
    async resolveTargets(matches: BankMatchModel[]): Promise<Map<string, BankMatchTarget>> {
        const targets: [string, BankMatchTargetType][] = [...new Map(matches.map(match => [match.targetId, match.targetType]))];
        const results: PromiseSettledResult<BankMatchTarget>[] = await Promise.allSettled(
            targets.map(async ([id, type]) => await this.resolveTarget(type, id))
        );
        const resolved: Map<string, BankMatchTarget> = new Map();
        for (const [index, result] of results.entries()) {
            const id: string | undefined = targets[index]?.[0];
            if (result.status === 'fulfilled' && id != undefined) {
                resolved.set(id, result.value);
            }
            // a failed request leaves the target to show by its id, anything else is a mistake for the error handler,
            // like a missing url of the config.
            else if (result.status === 'rejected' && !(result.reason instanceof HttpErrorResponse)) {
                throw result.reason;
            }
        }
        return resolved;
    }

    /**
     * Loads the document of the target of a match, like the pdf of an invoice.
     * @param target - The target, with the url of its document.
     * @returns The file, named as the api names it, or after the target, or undefined for a target without a document.
     */
    async resolveTargetFile(target: BankMatchTarget): Promise<BankFile | undefined> {
        if (target.fileUrl == undefined) {
            return undefined;
        }
        const response: HttpResponse<Blob> = await firstValueFrom(
            this.http.get(target.fileUrl, { responseType: 'blob', observe: 'response' })
        );
        // the api names the file. A browser hides the header of another origin that didn't expose it, and the file is
        // named after the target then.
        const content: Blob = response.body ?? new Blob();
        const extension: string = content.type === 'application/pdf' ? '.pdf' : '';
        const name: string = BankFileUtilities.findFileName(response.headers.get('content-disposition')) ?? `${target.name}${extension}`;
        return { name, content };
    }

    // a payment pays an invoice that was issued and has something open, or pays a credit note back.
    private async findInvoices(type: InvoiceType, search: string, received: boolean | undefined): Promise<BankMatchTargetOption[]> {
        const found: InvoiceModel[] = [];
        // further pages while those before held too few that are paid in the direction, which the api doesn't filter by.
        for (let page: number = 1; ; page++) {
            const params: BankParams = {
                page,
                limit: TARGET_LIMIT,
                ...search === '' ? {} : { search },
                issued: true,
                open: true,
                type
            };
            const invoices: PaginationResult<InvoiceModel> = await firstValueFrom(
                this.http.get<PaginationResult<InvoiceModel>>(this.resolveUrl('invoicingUrl', this.config.paths.invoices), { params })
            );
            found.push(...invoices.items.filter(invoice => received == undefined || this.isPaidWithReceived(invoice) === received));
            if (!invoices.items.length || found.length >= TARGET_LIMIT || page * TARGET_LIMIT >= invoices.totalAmount) {
                return found.slice(0, TARGET_LIMIT).map(invoice => ({ id: invoice.id, label: this.getInvoiceName(invoice) }));
            }
        }
    }

    // a self-billed invoice is paid by the user, and a credit note the other way around than its invoice.
    private isPaidWithReceived(invoice: InvoiceModel): boolean {
        return (invoice.selfBilled === true) === (invoice.type === InvoiceType.CREDIT_NOTE);
    }

    private async findExpenses(search: string): Promise<BankMatchTargetOption[]> {
        const params: BankParams = { page: 1, limit: TARGET_LIMIT, ...search === '' ? {} : { search } };
        const expenses: PaginationResult<ExpenseModel> = await firstValueFrom(
            this.http.get<PaginationResult<ExpenseModel>>(this.resolveUrl('bookkeepingUrl', this.config.paths.expenses), { params })
        );
        return expenses.items.map(expense => ({ id: expense.id, label: this.getExpenseName(expense) }));
    }

    private async findBookkeepingAccounts(search: string): Promise<BankMatchTargetOption[]> {
        // a closed account is booked on no more. The query of BookkeepingAccountQueryModel.
        const params: BankParams = { ...search === '' ? {} : { search }, open: true };
        const accounts: BookkeepingAccountModel[] = await firstValueFrom(
            this.http.get<BookkeepingAccountModel[]>(this.resolveUrl('bookkeepingUrl', this.config.paths.bookkeepingAccounts), { params })
        );
        return accounts.map(account => ({ id: account.id, label: this.getBookkeepingAccountName(account) }));
    }

    // a target of a match is named whatever it is now, like a closed account.
    private async resolveTarget(type: BankMatchTargetType, id: string): Promise<BankMatchTarget> {
        switch (type) {
            case BankMatchTargetType.INVOICE: {
                const url: string = this.resolveUrl('invoicingUrl', this.config.paths.invoices, id);
                const invoice: InvoiceModel = await firstValueFrom(this.http.get<InvoiceModel>(url));
                return { name: this.getInvoiceName(invoice), fileUrl: `${url}/${this.config.paths.invoicePdf}` };
            }
            case BankMatchTargetType.EXPENSE: {
                const url: string = this.resolveUrl('bookkeepingUrl', this.config.paths.expenses, id);
                const expense: ExpenseModel = await firstValueFrom(this.http.get<ExpenseModel>(url));
                const fileUrl: string | undefined = expense.receiptId == undefined
                    ? undefined
                    : this.resolveUrl(
                        'bookkeepingUrl',
                        this.config.paths.expenseReceipts,
                        expense.receiptId,
                        this.config.paths.receiptFile
                    );
                return { name: this.getExpenseName(expense), fileUrl, currency: expense.currency };
            }
            case BankMatchTargetType.ACCOUNT: {
                const url: string = this.resolveUrl('bookkeepingUrl', this.config.paths.bookkeepingAccounts, id);
                const account: BookkeepingAccountModel = await firstValueFrom(this.http.get<BookkeepingAccountModel>(url));
                return { name: this.getBookkeepingAccountName(account), fileUrl: undefined };
            }
        }
    }

    private getInvoiceName(invoice: InvoiceModel): string {
        const { company, companyName, firstName, lastName } = invoice.customerAddressData;
        const customer: string = company && companyName != undefined ? companyName : `${firstName} ${lastName}`;
        const name: string = `${invoice.number} ${customer}`;
        return invoice.type === InvoiceType.CREDIT_NOTE ? `${this.config.labels.common.creditNote} ${name}` : name;
    }

    private getExpenseName(expense: ExpenseModel): string {
        return `${expense.documentNumber} ${expense.supplier.name}`;
    }

    private getBookkeepingAccountName(account: BookkeepingAccountModel): string {
        return `${account.number} ${account.name}`;
    }

    // loads the pages one after the other until every item of the first answer's total is there, or a page is empty.
    private async resolveAllPages<T>(resolvePage: (page: number) => Promise<PaginationResult<T>>): Promise<T[]> {
        const items: T[] = [];
        for (let page: number = 1; ; page++) {
            const result: PaginationResult<T> = await resolvePage(page);
            items.push(...result.items);
            if (!result.items.length || items.length >= result.totalAmount) {
                return items;
            }
        }
    }

    // the paths are the config's as they are, as one holds a slash, like 'matches/suggestions'. Only ids are encoded.
    private resolveUrl(url: BankUrl, path: string, id?: string, subPath?: string): string {
        const base: string | undefined = this.config[url];
        if (base == undefined) {
            throw new Error(`The BankService needs the url of ${URL_PURPOSES[url]}. `
                + `Add provideBankConfig({ ${url} }) to the providers of your app.`);
        }
        return [
            base,
            path,
            ...id == undefined ? [] : [encodeURIComponent(id)],
            ...subPath == undefined ? [] : [subPath]
        ].join('/');
    }
}