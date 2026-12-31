import { HttpBackend, provideHttpClient } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { BookkeepingConfigChanges, EBilanzConfigChanges, provideBookkeepingConfig, provideEBilanzConfig } from '@service-soft/ngx-bookkeeping/api';
import { showDialogErrorHandler } from '@service-soft/ngx-error-handling/error-dialog';
import { provideErrorHandler } from '@service-soft/ngx-error-handling/error-handler';
import { applicationConfig } from '@storybook/angular';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';

import { ACCOUNT_IDS, ACCOUNTS, BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS, FISCAL_YEAR_PROPOSAL_2027, FISCAL_YEAR_REQUIREMENTS_2026, FISCAL_YEARS, POSTING_RULE_SET_2026, SETTINGS, toJson, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from './bookkeeping.fixtures';
import { E_BILANZ_BASE_URL } from './e-bilanz.fixtures';
import { FakeEBilanzBackendOptions } from './fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from './fake-e-bilanz-backend.model';

/**
 * Utilities for the stories of the views of the books, which render them against the answers of the fixtures.
 */
export abstract class BookkeepingStoryUtilities {
    /**
     * Provides a backend answering like the E-Bilanz routes and the bookkeeping routes would, the config of the books
     * with their url, the config of the E-Bilanz with its url, and an ErrorHandler that shows a refusal of the api in a
     * dialog. Each render of the story gets a backend of its own,
     * so a transmission starts when it renders, not when the stories load.
     * @param options - How the fake backend answers.
     * @param config - The config of the E-Bilanz of the story beside its url.
     * @param providers - Further providers of the story, like the LOCALE_ID.
     * @returns The decorator of the story.
     */
    static provideEBilanzBackend(
        options: FakeEBilanzBackendOptions = {},
        config: EBilanzConfigChanges = {},
        providers: (Provider | EnvironmentProviders)[] = []
    ): ReturnType<typeof applicationConfig> {
        return applicationConfig({
            providers: [
                provideHttpClient(),
                // a route for every url, as the first navigation of the iframe of a story would match none and fail
                provideRouter([{ path: '**', children: [] }]),
                { provide: HttpBackend, useFactory: () => new FakeEBilanzBackend(options).createBackend() },
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                provideEBilanzConfig({ baseUrl: E_BILANZ_BASE_URL, ...config }),
                provideErrorHandler(showDialogErrorHandler()),
                ...providers
            ]
        });
    }

    /**
     * Gets the answer of a route that answers a model, as json.
     * @param model - The model, like a report of the fixtures.
     * @returns The answer.
     */
    static getAnswer(model: unknown): FakeAnswer {
        return { status: 200, body: toJson(model) };
    }

    /**
     * Provides a backend answering like the bookkeeping routes would: the settings, the fiscal years and the accounts
     * of the fixtures, and the answers of the story, with an ErrorHandler that shows a refusal of the api in a dialog.
     * @param answers - What else to answer, by the method and the path below the base url, like 'GET entries'.
     * @param config - The config of the story beside the base url.
     * @returns The decorator of the story.
     */
    static provideBackend(
        answers: Record<string, FakeAnswer>,
        config: BookkeepingConfigChanges = {}
    ): ReturnType<typeof applicationConfig> {
        const books: Record<string, FakeAnswer> = {
            'GET settings': { status: 200, body: toJson(SETTINGS) },
            'GET fiscal-years': { status: 200, body: toJson(FISCAL_YEARS) },
            'GET accounts': { status: 200, body: toJson(ACCOUNTS) },
            'GET settings/vat-method-offers': { status: 200, body: [] },
            'GET obligation-kinds': { status: 200, body: [] },
            'POST fiscal-years/proposal': { status: 200, body: toJson(FISCAL_YEAR_PROPOSAL_2027) },
            'GET posting-rule-sets': { status: 200, body: toJson([POSTING_RULE_SET_2026]) },
            'GET vat-purchase-accounts': { status: 200, body: toJson(VAT_PURCHASE_ACCOUNTS) },
            'GET vat-payment-accounts': { status: 200, body: toJson(VAT_PAYMENT_ACCOUNTS) },
            'GET vat-uncharged-kinds': { status: 200, body: toJson(VAT_UNCHARGED_KINDS) },
            'GET vat-stated-kinds': { status: 200, body: toJson(VAT_STATED_KINDS) },
            [`POST fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: { status: 200, body: toJson(FISCAL_YEAR_REQUIREMENTS_2026) },
            [`GET fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing-result-account`]: {
                status: 200,
                body: { resultAccountId: ACCOUNT_IDS.carriedForward }
            },
            ...answers
        };
        const routes: Record<string, FakeAnswer> = Object.fromEntries(Object.entries(books).map(([route, answer]) => {
            const [method, path] = route.split(' ');
            return [`${method} ${BOOKKEEPING_BASE_URL}/${path}`, answer];
        }));
        return applicationConfig({
            providers: [
                provideHttpClient(),
                // a route for every url, as the first navigation of the iframe of a story would match none and fail
                provideRouter([{ path: '**', children: [] }]),
                HttpTestingUtilities.provideAnswers(routes),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, ...config }),
                provideErrorHandler(showDialogErrorHandler())
            ]
        });
    }
}