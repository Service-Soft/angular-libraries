import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Provider } from '@angular/core';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { BankTransactionDetailsModel } from 'zibri-contract';

import { ACCOUNTS, APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BOOKKEEPING_ACCOUNTS, BOOKKEEPING_BASE_URL, CARD_PAYMENT, IDS, INVOICES, INVOICING_BASE_URL, MATCHES, OPEN_CREDIT_NOTE, OPEN_INVOICES, RENT_EXPENSE, SOFTWARE_EXPENSE, STATEMENTS, SUGGESTIONS, toJson, TRANSACTION_DETAILS, TRANSACTION_SUGGESTIONS, TRANSACTIONS, VAT_PAYMENT_QUESTION, VAT_SALES_QUESTION } from './bank.fixtures';

/**
 * A backend for the specs and stories that answers like the bank, approval request, invoicing and bookkeeping routes
 * would, from the fixtures. An answer is named by the method and the path of its request, like
 * 'GET /api/bank/accounts', and may name values of the query the request needs to have, like
 * 'GET /api/bank/matches?transactionId=…', for the routes whose answer depends on one. The answer naming the most
 * values a request has wins.
 */
export abstract class BankBackendUtilities {
    /**
     * Gets the answers of the routes from the fixtures: the accounts, the statements and the transactions of the
     * business account, filtered by their match status, the matches and the suggestions of each transaction, the approval
     * requests of the suggestions, and the invoices, the expense and the accounts of the books to match with.
     * @returns The answers.
     */
    static getAnswers(): Record<string, FakeAnswer> {
        const matches: [string, FakeAnswer][] = Object.entries(MATCHES).map(([transactionId, items]) => [
            `GET ${BANK_BASE_URL}/matches?transactionId=${transactionId}`,
            this.getPage(items)
        ]);
        const suggestions: [string, FakeAnswer][] = TRANSACTIONS.map(transaction => [
            `GET ${BANK_BASE_URL}/transactions/${transaction.id}/suggestions`,
            { status: 200, body: toJson(TRANSACTION_SUGGESTIONS[transaction.id] ?? []) }
        ]);
        const matched: BankTransactionDetailsModel[] = TRANSACTION_DETAILS.filter(details => Number(details.openAmount) === 0);
        const awaiting: BankTransactionDetailsModel[] = TRANSACTION_DETAILS
            .filter(details => !matched.includes(details) && details.awaitingApproval);
        const open: BankTransactionDetailsModel[] = TRANSACTION_DETAILS
            .filter(details => !matched.includes(details) && !awaiting.includes(details));
        return {
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS) },
            [`GET ${BANK_BASE_URL}/statements`]: this.getPage(STATEMENTS),
            [`GET ${BANK_BASE_URL}/statements?accountId=${IDS.reserve}`]: this.getPage([]),
            [`GET ${BANK_BASE_URL}/transactions`]: this.getPage(TRANSACTION_DETAILS),
            [`GET ${BANK_BASE_URL}/transactions?matchStatus=OPEN`]: this.getPage(open),
            [`GET ${BANK_BASE_URL}/transactions?matchStatus=AWAITING_APPROVAL`]: this.getPage(awaiting),
            [`GET ${BANK_BASE_URL}/transactions?matchStatus=MATCHED`]: this.getPage(matched),
            [`GET ${BANK_BASE_URL}/transactions?statementId=${IDS.statement10}`]: this.getPage([]),
            [`GET ${BANK_BASE_URL}/transactions?accountId=${IDS.reserve}`]: this.getPage([]),
            ...Object.fromEntries(suggestions),
            ...Object.fromEntries(matches),
            // the payment by card isn't in the list of the transactions, and only shows on its own
            [`GET ${BANK_BASE_URL}/transactions/${CARD_PAYMENT.id}/suggestions`]: { status: 200, body: [] },
            [`GET ${BANK_BASE_URL}/matches?transactionId=${CARD_PAYMENT.id}`]: this.getPage([]),
            ...Object.fromEntries(SUGGESTIONS.map(request => [
                `GET ${APPROVAL_REQUESTS_BASE_URL}/${request.id}`,
                // eslint-disable-next-line unicorn/no-null -- the api answers null while there is no decision
                { status: 200, body: toJson({ request, decision: null }) }
            ])),
            [`GET ${INVOICING_BASE_URL}/invoices`]: this.getPage(OPEN_INVOICES),
            [`GET ${INVOICING_BASE_URL}/invoices?type=CREDIT_NOTE`]: this.getPage([OPEN_CREDIT_NOTE]),
            ...Object.fromEntries(INVOICES.map(invoice => [
                `GET ${INVOICING_BASE_URL}/invoices/${invoice.id}`,
                { status: 200, body: toJson(invoice) }
            ])),
            [`GET ${BOOKKEEPING_BASE_URL}/expenses`]: this.getPage([RENT_EXPENSE, SOFTWARE_EXPENSE]),
            ...Object.fromEntries([RENT_EXPENSE, SOFTWARE_EXPENSE].map(expense => [
                `GET ${BOOKKEEPING_BASE_URL}/expenses/${expense.id}`,
                { status: 200, body: toJson(expense) }
            ])),
            [`GET ${BOOKKEEPING_BASE_URL}/accounts?open=true`]: {
                status: 200,
                body: toJson(BOOKKEEPING_ACCOUNTS.filter(account => account.closedAt == undefined))
            },
            // only the bank fees and the assets sold are asked about
            [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-question`]: {
                status: 200,
                // eslint-disable-next-line unicorn/no-null -- the api answers null while nothing is proposed
                body: toJson({ question: '', kinds: [], proposedKind: null, isRequired: false })
            },
            [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-question?accountId=${IDS.feesAccount}`]: { status: 200, body: toJson(VAT_PAYMENT_QUESTION) },
            [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-question?accountId=${IDS.assetSalesAccount}`]: { status: 200, body: toJson(VAT_SALES_QUESTION) },
            ...Object.fromEntries(BOOKKEEPING_ACCOUNTS.map(account => [
                `GET ${BOOKKEEPING_BASE_URL}/accounts/${account.id}`,
                { status: 200, body: toJson(account) }
            ]))
        };
    }

    /**
     * Gets the answer of a page of a list that holds all of its items.
     * @param items - The items.
     * @returns The answer, a PaginationResult as json.
     */
    static getPage(items: unknown[]): FakeAnswer {
        return { status: 200, body: toJson({ items, totalAmount: items.length }) };
    }

    /**
     * Finds the answer of a request.
     * @param request - The request.
     * @param answers - The answers, by the method, the path and the values of the query they need.
     * @returns The answer naming the most values of the query of the request, or undefined for none.
     */
    static findAnswer(request: HttpRequest<unknown>, answers: Record<string, FakeAnswer>): FakeAnswer | undefined {
        const url: URL = new URL(request.urlWithParams, document.baseURI);
        const matching: [URL, FakeAnswer][] = Object.entries(answers).flatMap(([key, answer]): [URL, FakeAnswer][] => {
            const [method, path = ''] = key.split(' ');
            const keyUrl: URL = new URL(path, document.baseURI);
            const isMatch: boolean = method === request.method
                && keyUrl.pathname === url.pathname
                && [...keyUrl.searchParams].every(([name, value]) => url.searchParams.get(name) === value);
            return isMatch ? [[keyUrl, answer]] : [];
        });
        const best: [URL, FakeAnswer] | undefined = matching.reduce<[URL, FakeAnswer] | undefined>((found, candidate) => {
            return found == undefined || [...candidate[0].searchParams].length > [...found[0].searchParams].length ? candidate : found;
        }, undefined);
        return best?.[1];
    }

    /**
     * Provides a backend that answers requests itself, right away, so a story shows the state they lead to once it
     * rendered. The answers of a story replace those of its meta, see HttpTestingUtilities.provideBackend.
     * @param answers - What to answer.
     * @returns The provider. A request it has no answer for fails with 404.
     */
    static provideAnswers(answers: Record<string, FakeAnswer>): Provider {
        return HttpTestingUtilities.provideBackend(request => this.findAnswer(request, answers));
    }

    /**
     * Answers every open request of a HttpTestingController there is an answer for.
     * @param controller - The controller of the test.
     * @param answers - What to answer.
     * @returns The requests it answered, to check what they sent. Requests without an answer stay open.
     */
    static flushAll(controller: HttpTestingController, answers: Record<string, FakeAnswer>): TestRequest[] {
        const requests: TestRequest[] = controller.match(request => this.findAnswer(request, answers) != undefined);
        for (const request of requests) {
            const answer: FakeAnswer = this.findAnswer(request.request, answers) ?? { status: 404 };
            // eslint-disable-next-line unicorn/no-null -- an answer without a body is null, as the browser hands it over
            request.flush(answer.body ?? null, { status: answer.status, statusText: answer.status < 400 ? 'OK' : 'Error' });
        }
        return requests;
    }
}