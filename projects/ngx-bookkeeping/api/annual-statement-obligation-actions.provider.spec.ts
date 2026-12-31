import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, createEnvironmentInjector, EnvironmentInjector, ErrorHandler, PLATFORM_ID, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, MockInstance, test, vi } from 'vitest';
import { BookkeepingObligationKindModel } from 'zibri-contract';

import { BOOKKEEPING_BASE_URL } from '../fixtures/bookkeeping.fixtures';
import { AnnualStatementObligationAction } from './annual-statement-obligation-action.model';
import { ANNUAL_STATEMENT_OBLIGATION_ACTIONS, provideAnnualStatementObligationActions } from './annual-statement-obligation-actions.provider';
import { provideBookkeepingConfig } from './bookkeeping-config.provider';

@Component({ selector: 'ngx-dialog', template: '' })
class DialogComponent {}

function createAction(conformance: string, name: string, label: string): AnnualStatementObligationAction {
    return { conformance, name, label, loadDialog: async (): Promise<Type<unknown>> => await Promise.resolve(DialogComponent) };
}

const DISCLOSURE_KIND: BookkeepingObligationKindModel = { conformance: 'hgb-corporation', name: 'disclosure', actions: ['deposit'] };

/**
 * The url of the books of a route, beside the ones of the app.
 */
const SECTION_URL: string = '/api/section/books';

/**
 * Provides the actions on a route with books of its own, beside the books of the app, and answers what its check asks
 * of the obligations of the api with actions.
 * @param actions - The actions the route registers.
 * @param answer - The answer of `GET /obligation-kinds` at the url of the route.
 * @param answer.body - The obligations it answers, or null for an error, which has no body.
 * @param answer.status - The status it answers with.
 * @returns What the ErrorHandler got.
 */
async function check(
    actions: AnnualStatementObligationAction[],
    answer: { body: BookkeepingObligationKindModel[] | null, status: number }
): Promise<unknown[]> {
    const handleError: MockInstance<ErrorHandler['handleError']> = vi.spyOn(ErrorHandler.prototype, 'handleError').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    createEnvironmentInjector(
        [provideBookkeepingConfig({ baseUrl: SECTION_URL }), provideAnnualStatementObligationActions(...actions)],
        TestBed.inject(EnvironmentInjector)
    );
    // the check sends its request once the injector is created
    await new Promise(resolve => setTimeout(resolve));
    TestBed.inject(HttpTestingController)
        .expectOne(`${SECTION_URL}/obligation-kinds`)
        .flush(answer.body, { status: answer.status, statusText: answer.status < 400 ? 'OK' : 'Error' });
    await new Promise(resolve => setTimeout(resolve));
    const errors: unknown[] = handleError.mock.calls.map((call: unknown[]) => call[0]);
    handleError.mockRestore();
    return errors;
}

describe('provideAnnualStatementObligationActions', () => {
    test('registers no action by default', () => {
        expect(TestBed.inject(ANNUAL_STATEMENT_OBLIGATION_ACTIONS)).toEqual([]);
    });

    test('keeps the actions of the parent injector, of which one of the same conformance and name is replaced', () => {
        const adoption: AnnualStatementObligationAction = createAction('hgb-corporation', 'adoption', 'Adopt');
        const disclosure: AnnualStatementObligationAction = createAction('hgb-corporation', 'disclosure', 'Disclose');
        const otherDisclosure: AnnualStatementObligationAction = createAction('hgb-corporation', 'disclosure', 'Deposit');
        TestBed.configureTestingModule({ providers: [provideAnnualStatementObligationActions(adoption, disclosure)] });
        const child: EnvironmentInjector = createEnvironmentInjector(
            [provideAnnualStatementObligationActions(otherDisclosure)],
            TestBed.inject(EnvironmentInjector)
        );

        expect(TestBed.inject(ANNUAL_STATEMENT_OBLIGATION_ACTIONS)).toEqual([adoption, disclosure]);
        expect(child.get(ANNUAL_STATEMENT_OBLIGATION_ACTIONS)).toEqual([adoption, otherDisclosure]);
    });

    test('checks the books of the injector it is provided in, like a route, where every obligation with actions has an action', async () => {
        const errors: unknown[] = await check([createAction('hgb-corporation', 'disclosure', 'Deposit')], { body: [DISCLOSURE_KIND], status: 200 });

        expect(errors).toEqual([]);
        TestBed.inject(HttpTestingController).expectNone(`${BOOKKEEPING_BASE_URL}/obligation-kinds`);
    });

    test('tells the ErrorHandler of an obligation of the api with actions of its conformance without an action, naming it', async () => {
        const errors: unknown[] = await check([createAction('hgb-corporation', 'adoption', 'Adopt')], { body: [DISCLOSURE_KIND], status: 200 });

        expect(errors).toHaveLength(1);
        expect(String(errors[0])).toContain('hgb-corporation/disclosure');
    });

    test('tells the ErrorHandler of an api it couldn\'t ask to turn the route on', async () => {
        // eslint-disable-next-line unicorn/no-null -- an error the api answers has no body
        const errors: unknown[] = await check([], { body: null, status: 404 });

        expect(String(errors[0])).toContain('obligationKindsRoute');
    });

    test('blames the route only for its absence, not for another refusal of the api', async () => {
        // eslint-disable-next-line unicorn/no-null -- an error the api answers has no body
        const errors: unknown[] = await check([], { body: null, status: 500 });

        expect(errors).toHaveLength(1);
        expect(String(errors[0])).not.toContain('obligationKindsRoute');
    });

    test('checks nothing while the page is rendered on the server', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                provideAnnualStatementObligationActions(),
                { provide: PLATFORM_ID, useValue: 'server' }
            ]
        });
        TestBed.inject(ANNUAL_STATEMENT_OBLIGATION_ACTIONS);
        await new Promise(resolve => setTimeout(resolve));

        TestBed.inject(HttpTestingController).expectNone(`${BOOKKEEPING_BASE_URL}/obligation-kinds`);
    });
});