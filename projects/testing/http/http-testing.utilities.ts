import { HttpBackend, HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Provider } from '@angular/core';
import { of, throwError } from 'rxjs';

import { FakeAnswer } from './fake-answer.model';

/**
 * Utilities for a backend that isn't there, like in a story.
 */
export abstract class HttpTestingUtilities {
    /**
     * Provides a backend that answers requests itself, right away, so a story shows the state they lead to once it
     * rendered: `providers: [provideHttpClient(), HttpTestingUtilities.provideAnswers({ 'POST /api/login': ... })]`.
     * The interceptors of the app run before it, as before a server. Being the backend of the HttpClient, the last one
     * provided answers: storybook provides those of a story after those of its meta, so a story replaces the answers of
     * its meta with its own.
     * @param answers - What to answer, by the method and the path of the request. One with a query, like
     * 'GET /api/users?page=2', only answers requests with these values in theirs, before the one without.
     * @returns The provider. A request it has no answer for fails with 404.
     */
    static provideAnswers(answers: Record<string, FakeAnswer>): Provider {
        return this.provideBackend(request => this.findAnswer(request, answers));
    }

    /**
     * Provides a backend that answers requests itself, like provideAnswers, with the answer it finds for a request, like
     * one that reads its query as well.
     * @param findAnswer - Finds the answer of a request, undefined for one it has none for.
     * @returns The provider. A request it has no answer for fails with 404.
     */
    static provideBackend(findAnswer: (request: HttpRequest<unknown>) => FakeAnswer | undefined): Provider {
        // the backend, not an interceptor: interceptors of every provideHttpClient run one after the other, so the one
        // of a meta would answer before the one of its story, while of several backends only the last one is used
        const backend: HttpBackend = {
            handle: request => {
                const answer: FakeAnswer = findAnswer(request) ?? { status: 404 };
                return answer.status < 400
                    ? of(new HttpResponse({ status: answer.status, body: answer.body, url: request.url }))
                    : throwError(() => new HttpErrorResponse({ status: answer.status, error: answer.body, url: request.url }));
            }
        };
        return { provide: HttpBackend, useValue: backend };
    }

    /**
     * Answers every open request of a HttpTestingController there is an answer for, by the method and the path of the
     * request, like provideAnswers: `HttpTestingUtilities.flushAll(controller, { 'GET /api/users': ... })`.
     * For a view that loads several things at once, whose requests are then answered in one go.
     * @param controller - The controller of the test.
     * @param answers - What to answer, by the method and the path of the request, as provideAnswers takes them.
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

    /**
     * Answers a request of a HttpTestingController with 204 and no body, as the browser hands it to a json request:
     * as null. An empty string, which flush('') hands over, is no answer a browser gives.
     * @param request - The request.
     */
    static flushNoContent(request: TestRequest): void {
        // eslint-disable-next-line unicorn/no-null
        request.flush(null, { status: 204, statusText: 'No Content' });
    }

    private static findAnswer(request: HttpRequest<unknown>, answers: Record<string, FakeAnswer>): FakeAnswer | undefined {
        const key: string = this.getKey(request);
        const withQuery: string | undefined = Object.keys(answers).find(candidate => {
            const [path, query] = candidate.split('?');
            return path === key && query != undefined && [...new URLSearchParams(query)].every(([name, value]) => request.params.get(name) === value);
        });
        return answers[withQuery ?? key];
    }

    private static getKey(request: HttpRequest<unknown>): string {
        return `${request.method} ${new URL(request.url, document.baseURI).pathname}`;
    }
}