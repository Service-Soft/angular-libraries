import { HttpBackend, provideHttpClient } from '@angular/common/http';
import { Provider } from '@angular/core';
import { BookkeepingConfigChanges, EBilanzConfigChanges, provideBookkeepingConfig, provideEBilanzConfig } from '@service-soft/ngx-bookkeeping/api';
import { applicationConfig } from '@storybook/angular';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';

import { ACCOUNTS, BOOKKEEPING_BASE_URL, FISCAL_YEARS, SETTINGS, toJson } from './bookkeeping.fixtures';
import { E_BILANZ_BASE_URL } from './e-bilanz.fixtures';
import { FakeEBilanzBackendOptions } from './fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from './fake-e-bilanz-backend.model';

/**
 * Utilities for the stories of the views of the books, which render them against the answers of the fixtures.
 */
export abstract class BookkeepingStoryUtilities {
    /**
     * Provides a backend answering like the E-Bilanz routes and the bookkeeping routes would, the config of the books
     * with their url, and the config of the E-Bilanz with its url. Each render of the story gets a backend of its own,
     * so a transmission starts when it renders, not when the stories load.
     * @param options - How the fake backend answers.
     * @param config - The config of the E-Bilanz of the story beside its url.
     * @param providers - Further providers of the story, like the LOCALE_ID.
     * @returns The decorator of the story.
     */
    static provideEBilanzBackend(
        options: FakeEBilanzBackendOptions = {},
        config: EBilanzConfigChanges = {},
        providers: Provider[] = []
    ): ReturnType<typeof applicationConfig> {
        return applicationConfig({
            providers: [
                provideHttpClient(),
                { provide: HttpBackend, useFactory: () => new FakeEBilanzBackend(options).createBackend() },
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                provideEBilanzConfig({ baseUrl: E_BILANZ_BASE_URL, ...config }),
                ...providers
            ]
        });
    }

    /**
     * Waits for an element the view renders once it is clicked or once the api answered, like the result of a
     * transmission the E-Bilanz loads again for after 2 seconds. Gives up after 5 seconds.
     * @param root - The element or document to look in.
     * @param selector - The selector of the element.
     * @param text - The text the element has, without the whitespace around it. Any text when left out.
     * @returns The first element that matches.
     */
    static async waitForElement<T extends Element>(root: ParentNode, selector: string, text?: string): Promise<T> {
        for (let attempt: number = 0; attempt < 250; attempt++) {
            const found: T | undefined = [...root.querySelectorAll<T>(selector)]
                .find(element => text == undefined || element.textContent.trim() === text);
            if (found != undefined) {
                return found;
            }
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        throw new Error(`Nothing matches ${selector}.`);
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
     * of the fixtures, and the answers of the story.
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
            ...answers
        };
        const routes: Record<string, FakeAnswer> = Object.fromEntries(Object.entries(books).map(([route, answer]) => {
            const [method, path] = route.split(' ');
            return [`${method} ${BOOKKEEPING_BASE_URL}/${path}`, answer];
        }));
        return applicationConfig({
            providers: [
                provideHttpClient(),
                HttpTestingUtilities.provideAnswers(routes),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, ...config })
            ]
        });
    }
}