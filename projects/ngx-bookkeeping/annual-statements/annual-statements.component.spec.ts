import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BookkeepingConfigChanges, BookkeepingLink, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FakeAnswer } from 'testing/http';
import { describe, expect, test } from 'vitest';
import { BookkeepingObligationModel, ErrorResponseBody, FiscalYearModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, createVatReturn, FISCAL_YEAR_2025, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, FISCAL_YEARS, toJson } from '../fixtures/bookkeeping.fixtures';
import { AnnualStatementsComponent } from './annual-statements.component';

// the route of the annual statement of a fiscal year, as an app gives it.
function getLink(fiscalYear: FiscalYearModel): BookkeepingLink {
    return ['/annual-statements', fiscalYear.id];
}

@Component({
    selector: 'ngx-host',
    template: '<ngx-annual-statements [fiscalYearLink]="getLink" canManage />',
    imports: [AnnualStatementsComponent]
})
class HostComponent {
    protected readonly getLink: (fiscalYear: FiscalYearModel) => BookkeepingLink = getLink;
}

@Component({
    selector: 'ngx-reading-host',
    template: '<ngx-annual-statements [fiscalYearLink]="getLink" />',
    imports: [AnnualStatementsComponent]
})
class ReadingHostComponent {
    protected readonly getLink: (fiscalYear: FiscalYearModel) => BookkeepingLink = getLink;
}

// the page of an annual statement the select opens.
@Component({ selector: 'ngx-annual-statement-page', template: '' })
class AnnualStatementPageComponent {}

// eslint-disable-next-line unicorn/no-null -- the api answers null for an open fiscal year
const OPEN_2025: FiscalYearModel = { ...FISCAL_YEAR_2025, closedAt: null };

// the open fiscal year 2026, whose annual statement was started.
const STARTED_2026: FiscalYearModel = { ...FISCAL_YEAR_2026, annualStatementStartedAt: new Date('2026-12-01T09:00:00.000Z') };

const ADOPTION: BookkeepingObligationModel = {
    conformance: 'hgb-corporation',
    name: 'adoption',
    description: 'Have the shareholders adopt the annual accounts of the fiscal year.',
    dueOn: '2026-11-30T00:00:00.000Z',
    // eslint-disable-next-line unicorn/no-null -- the api answers null for one not done
    fulfilledAt: null,
    manual: true,
    grantedActions: []
};

const E_BILANZ: BookkeepingObligationModel = {
    conformance: 'e-bilanz',
    name: 'e-bilanz',
    description: 'File the E-Bilanz.',
    dueOn: '2026-07-31T00:00:00.000Z',
    // eslint-disable-next-line unicorn/no-null -- the api answers null for one not done
    fulfilledAt: null,
    grantedActions: []
};

const OBLIGATIONS: string = `GET ${BOOKKEEPING_BASE_URL}/obligations`;

// the answer of the api naming the obligations of the closed fiscal year 2025
function ofYear2025(obligations: BookkeepingObligationModel[]): FakeAnswer {
    return { status: 200, body: toJson([{ fiscalYearId: FISCAL_YEAR_IDS.year2025, obligations }]) };
}

function getAnswers(fiscalYears: FiscalYearModel[] = FISCAL_YEARS, obligations: FakeAnswer = ofYear2025([])): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: toJson(fiscalYears) },
        [OBLIGATIONS]: obligations
    };
}

function configure(config: BookkeepingConfigChanges = {}): void {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([{ path: 'annual-statements/:id', component: AnnualStatementPageComponent }]),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, ...config })
        ]
    });
}

async function render<T>(
    host: Type<T>,
    answers: Record<string, FakeAnswer> = getAnswers()
): Promise<[ComponentFixture<T>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<T> = TestBed.createComponent(host);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

// the values of the rows, without the labels a row stacked on a phone shows before each.
function getRows(root: HTMLElement): string[][] {
    return [...root.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')]
        .map(cell => BookkeepingTestingUtilities.getText(cell.querySelector(':scope > span:not([aria-hidden])'))));
}

function getButtonTexts(root: HTMLElement): string[] {
    return [...root.querySelectorAll('button, a[ui-button]')].map(button => button.textContent.trim());
}

// the fiscal year chosen in the select of the annual statement to create, or undefined while it doesn't show.
function getChosen(root: HTMLElement): string | undefined {
    const select: HTMLElement | null = root.querySelector('ui-input-select [role="combobox"]');
    return select == undefined ? undefined : BookkeepingTestingUtilities.getText(select);
}

function clickCreate(root: HTMLElement): void {
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent.trim() === 'Create annual statement')?.click();
}

describe('AnnualStatementsComponent', () => {
    test('lists the fiscal years whose annual statement was started or that are closed, the latest first, with the next deadline', async () => {
        configure();
        const fiscalYears: FiscalYearModel[] = [FISCAL_YEAR_2025, STARTED_2026];
        const [, root, requests] = await render(HostComponent, getAnswers(fiscalYears, ofYear2025([ADOPTION, E_BILANZ])));

        expect(getRows(root)).toEqual([
            ['2026', '01/01/2026 – 12/31/2026', 'Open', ''],
            ['2025', '01/01/2025 – 12/31/2025', 'Obligations open', '07/31/2026']
        ]);
        expect([...root.querySelectorAll('tbody a')].map(link => link.getAttribute('href'))).toEqual([
            `/annual-statements/${FISCAL_YEAR_IDS.year2026}`,
            `/annual-statements/${FISCAL_YEAR_IDS.year2025}`
        ]);
        // every fiscal year has its annual statement, so there is none to create, and the obligations come in one request
        expect(getButtonTexts(root)).toEqual([]);
        expect(requests.filter(request => request.request.url.endsWith('/obligations')).length).toBe(1);
    });

    test('shows no deadline for an open fiscal year, whose returns during the year its annual statement doesn\'t wait for', async () => {
        configure();
        const obligations: FakeAnswer = {
            status: 200,
            body: toJson([{ fiscalYearId: FISCAL_YEAR_IDS.year2026, obligations: [createVatReturn(2026, 3, '171')] }])
        };
        const [, root] = await render(HostComponent, getAnswers([FISCAL_YEAR_2025, STARTED_2026], obligations));

        expect(getRows(root)[0]).toEqual(['2026', '01/01/2026 – 12/31/2026', 'Open', '']);
    });

    test('calls a closed fiscal year done once every obligation is, without a deadline', async () => {
        configure();
        const adopted: BookkeepingObligationModel = { ...ADOPTION, fulfilledAt: '2026-11-20T00:00:00.000Z' };
        const [, root] = await render(HostComponent, getAnswers(FISCAL_YEARS, ofYear2025([adopted])));

        expect(getRows(root)).toEqual([['2025', '01/01/2025 – 12/31/2025', 'Done', '']]);
    });

    test('calls a closed fiscal year whose obligations couldn\'t be loaded closed, without a deadline', async () => {
        configure();
        const [, root] = await render(HostComponent, getAnswers(FISCAL_YEARS, { status: 503 }));

        expect(getRows(root)).toEqual([['2025', '01/01/2025 – 12/31/2025', 'Obligations open', '']]);
        expect(root.querySelector('[role="alert"]')).toBeNull();
    });

    test('offers the open fiscal years without an annual statement, the earliest that ended chosen, and starts and opens the one chosen', async () => {
        configure();
        const [fixture, root, requests] = await render(HostComponent, getAnswers([OPEN_2025, FISCAL_YEAR_2026]));
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-empty-state'))).toContain('No annual statement was created yet.');
        expect(getChosen(root)).toBe('2025');
        expect(requests.some(request => request.request.url.endsWith('/obligations'))).toBe(false);

        clickCreate(root);
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({
            method: 'POST',
            url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/annual-statement`
        });
        request.flush(toJson({ ...OPEN_2025, annualStatementStartedAt: new Date('2026-12-08T09:00:00.000Z') }));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(TestBed.inject(Router).url).toBe(`/annual-statements/${FISCAL_YEAR_IDS.year2025}`);
        expect(getRows(root).map(row => row[0])).toEqual(['2025']);
        // 2026 is left to choose, which hasn't ended yet
        expect(getChosen(root)).toBe('');
    });

    test('hands on why the api refused to start the annual statement, and stays', async () => {
        configure();
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });

        const [fixture, root] = await render(HostComponent, getAnswers([OPEN_2025, FISCAL_YEAR_2026]));
        const message: string = 'The route is not turned on.';
        const refusal: ErrorResponseBody = { status: 404, name: 'NotFoundError', message, paragraphs: [message] };

        clickCreate(root);
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/annual-statement` })
            .flush(refusal, { status: 404, statusText: 'Not Found' });
        await BookkeepingTestingUtilities.render(fixture);

        expect(errors).toEqual([expect.objectContaining({ status: 404, error: refusal })]);
        expect(TestBed.inject(Router).url).toBe('/');
    });

    test('offers no annual statement to create to a user who may not manage the fiscal years', async () => {
        configure();
        const [, reading] = await render(ReadingHostComponent, getAnswers([OPEN_2025, FISCAL_YEAR_2026]));

        expect(BookkeepingTestingUtilities.getText(reading.querySelector('ui-empty-state'))).toContain('No annual statement was created yet.');
        expect(getButtonTexts(reading)).toEqual([]);
    });

    test('says that the books have no fiscal year yet, which the fiscal years add', async () => {
        configure();
        const [, root] = await render(HostComponent, getAnswers([]));

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-empty-state'))).toContain('The books have no fiscal year yet.');
        expect(getButtonTexts(root)).toEqual([]);
        expect(root.querySelector('table')).toBeNull();
    });

    test('says when the books couldn\'t be loaded', async () => {
        configure();
        const [, root] = await render(HostComponent, { ...getAnswers(), [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 503 } });

        expect(root.querySelector('[role="alert"]')?.textContent.trim()).toBe('The books couldn\'t be loaded.');
    });
});