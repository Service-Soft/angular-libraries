import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationInitStatus, ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EntityCallbackSet, EntityCallbacksUtilities } from '@service-soft/entity-form-definitions';
import { describe, expect, MockInstance, test, vi } from 'vitest';
import { EntityDefinitionCheckInputModel, EntityDefinitionCheckResultModel } from 'zibri-contract';

import { provideEntityDefinitionCheck } from './entity-definition-check.provider';
import { provideEntityDefinitions } from './entity-definitions.provider';

const URL: string = 'https://api.example.com/entity-definitions';

/**
 * A task, typed for its callbacks.
 */
type Task = {
    /**
     * Whether the task is done.
     */
    done: boolean,
    /**
     * When the task is due.
     */
    dueDate?: Date
};

const TASK_CALLBACKS: EntityCallbackSet = EntityCallbacksUtilities.define<Task>('Task', {
    dueDate: { required: task => task.done === true }
});

/**
 * The answer of the api, a body or an error status.
 */
type CheckAnswer = {
    /**
     * The body of the answer.
     */
    body: EntityDefinitionCheckResultModel | null,
    /**
     * The status of the answer, 0 for an api that isn't reached.
     */
    status: number
};

/**
 * Starts the app with the callbacks of a task and the check, and answers the check of the api.
 * @param answer - The answer of `POST /check`.
 * @returns How the start ended, and what the app sent.
 */
async function start(answer: CheckAnswer): Promise<{ result: PromiseSettledResult<unknown>, sent: unknown }> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideEntityDefinitions({ callbacks: [TASK_CALLBACKS] }),
            // beside the one of the app, as a library adds its components
            provideEntityDefinitions({ components: { color: async () => await Promise.reject(new Error('Not loaded by the check.')) } }),
            provideEntityDefinitionCheck(URL)
        ]
    });
    const done: Promise<unknown> = TestBed.inject(ApplicationInitStatus).donePromise;
    // the check sends its request once the initializers run
    await new Promise(resolve => setTimeout(resolve));
    const request: ReturnType<HttpTestingController['expectOne']> = TestBed.inject(HttpTestingController).expectOne(`${URL}/check`);
    const sent: unknown = request.request.body;
    if (answer.status === 0) {
        request.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    }
    else {
        request.flush(answer.body, { status: answer.status, statusText: answer.status < 400 ? 'OK' : 'Error' });
    }
    const [result] = await Promise.allSettled([done]);
    if (result == undefined) {
        throw new Error('The start has no result.');
    }
    return { result, sent };
}

describe('provideEntityDefinitionCheck', () => {
    test('sends the names of the callbacks and components of every provideEntityDefinitions, and starts the app where they fit', async () => {
        const { result, sent } = await start({ body: { works: true }, status: 201 });

        const expected: EntityDefinitionCheckInputModel = { callbacks: ['Task.dueDate.required'], components: ['color'] };
        expect(sent).toEqual(expected);
        expect(result.status).toBe('fulfilled');
    });

    test('fails to start in dev mode where they don\'t fit, naming the callbacks', async () => {
        const { result } = await start({
            body: { works: false, missingInFrontend: ['Task.title.display'], unreferenced: ['Task.dueDate.required'] },
            status: 201
        });

        expect(result.status).toBe('rejected');
        const message: string = result.status === 'rejected' ? String(result.reason) : '';
        expect(message).toContain('Task.title.display');
        expect(message).toContain('Task.dueDate.required');
    });

    test('fails to start in dev mode where a component is missing, naming it', async () => {
        const { result } = await start({ body: { works: false, missingComponentsInFrontend: ['zibri-bookkeeping.journal-entry'] }, status: 201 });

        expect(result.status).toBe('rejected');
        expect(result.status === 'rejected' ? String(result.reason) : '')
            .toContain('no component of the app: zibri-bookkeeping.journal-entry.');
    });

    test('says where to find the callbacks an api in production doesn\'t name', async () => {
        const { result } = await start({ body: { works: false }, status: 201 });

        expect(result.status === 'rejected' ? String(result.reason) : '').toContain('The logs of the api name them');
    });

    test('starts the app with an api without the check route, and tells the ErrorHandler', async () => {
        const handleError: MockInstance<ErrorHandler['handleError']> = vi.spyOn(ErrorHandler.prototype, 'handleError').mockImplementation(() => undefined);

        // eslint-disable-next-line unicorn/no-null -- the body of a response without one
        const { result } = await start({ body: null, status: 404 });

        expect(result.status).toBe('fulfilled');
        expect(String(handleError.mock.calls[0]?.[0])).toContain('EntityDefinitionController');
        handleError.mockRestore();
    });

    test('starts the app with an api it doesn\'t reach, telling no one', async () => {
        const handleError: MockInstance<ErrorHandler['handleError']> = vi.spyOn(ErrorHandler.prototype, 'handleError').mockImplementation(() => undefined);

        // eslint-disable-next-line unicorn/no-null -- the body of a response without one
        const { result } = await start({ body: null, status: 0 });

        expect(result.status).toBe('fulfilled');
        expect(handleError).not.toHaveBeenCalled();
        handleError.mockRestore();
    });
});