import { HttpErrorResponse } from '@angular/common/http';
import { ErrorResponseBody, ValidationProblem } from 'zibri-contract';

/**
 * Utilities for the errors zibri answers requests with.
 */
export abstract class ErrorResponseUtilities {
    /**
     * Finds the error body of zibri in what a request failed with.
     * @param error - What the request failed with.
     * @returns The body, or undefined for an error that isn't one of zibri's, like without a connection.
     */
    static findErrorResponseBody(error: unknown): ErrorResponseBody | undefined {
        if (!(error instanceof HttpErrorResponse) || typeof error.error !== 'object' || error.error == undefined) {
            return undefined;
        }
        const body: object = error.error as object;
        const name: unknown = Reflect.get(body, 'name');
        const message: unknown = Reflect.get(body, 'message');
        const paragraphs: unknown = Reflect.get(body, 'paragraphs');
        if (typeof name !== 'string' || typeof message !== 'string' || !Array.isArray(paragraphs)) {
            return undefined;
        }
        const traceId: unknown = Reflect.get(body, 'traceId');
        return {
            status: error.status,
            name,
            message,
            paragraphs: paragraphs.filter((paragraph: unknown) => typeof paragraph === 'string'),
            problems: this.findProblems(Reflect.get(body, 'problems')),
            traceId: typeof traceId === 'string' ? traceId : undefined
        };
    }

    /**
     * Finds the message of zibri in what a request failed with, to show it to the user, like why a request was refused.
     * @param error - What the request failed with.
     * @returns The paragraphs of the message, one per line, or undefined for an error that isn't one of zibri's.
     */
    static findMessage(error: unknown): string | undefined {
        const body: ErrorResponseBody | undefined = this.findErrorResponseBody(error);
        if (body == undefined) {
            return undefined;
        }
        return body.paragraphs.length ? body.paragraphs.join('\n') : body.message;
    }

    /**
     * Reads the body of a refused request that answered with a file, like a download, which holds the error of the
     * server as a Blob, so findErrorResponseBody and findMessage find it.
     * @param error - What the request failed with.
     * @returns The error with its body read as json, or the error as it is when its body is no json Blob.
     */
    static async resolveReadableError(error: unknown): Promise<unknown> {
        if (!(error instanceof HttpErrorResponse) || !(error.error instanceof Blob)) {
            return error;
        }
        try {
            const body: unknown = JSON.parse(await error.error.text());
            return new HttpErrorResponse({ error: body, headers: error.headers, status: error.status, url: error.url ?? undefined });
        }
        catch {
            // a body that is no json, like a page of a proxy, says nothing the user could read either.
            return error;
        }
    }

    private static findProblems(problems: unknown): ValidationProblem[] | undefined {
        return Array.isArray(problems) ? problems.filter((problem: unknown) => this.isProblem(problem)) : undefined;
    }

    private static isProblem(problem: unknown): problem is ValidationProblem {
        return typeof problem === 'object'
            && problem != undefined
            && typeof Reflect.get(problem, 'key') === 'string'
            && typeof Reflect.get(problem, 'code') === 'string'
            && typeof Reflect.get(problem, 'message') === 'string';
    }
}