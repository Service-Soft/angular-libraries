import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookkeepingLink, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { FakeAnswer } from 'testing/http';
import { beforeEach, describe, expect, test } from 'vitest';
import { BookkeepingDraftExpenseModel, BookkeepingDraftsModel, FiscalYearModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_2025, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, toJson } from '../fixtures/bookkeeping.fixtures';
import { FiscalYearDraftsComponent } from './fiscal-year-drafts.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-fiscal-year-drafts [fiscalYear]="fiscalYear()" [expenseLink]="getExpenseLink" />',
    imports: [FiscalYearDraftsComponent]
})
class HostComponent {
    readonly fiscalYear: InputSignal<FiscalYearModel> = input<FiscalYearModel>(FISCAL_YEAR_2026);

    // the page of the supplier of a draft expense, as an app gives it
    protected readonly getExpenseLink: (expense: BookkeepingDraftExpenseModel) => BookkeepingLink | undefined = expense => {
        return expense.supplierId == undefined ? undefined : ['/suppliers', expense.supplierId];
    };
}

const DRAFTS_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/drafts`;

const DRAFTS: BookkeepingDraftsModel = {
    expenses: [
        {
            id: 'e1',
            documentNumber: 'EO-2026-04',
            documentDate: '2026-04-01T00:00:00.000Z',
            supplier: 'Example Offices Ltd.',
            supplierId: 'supplier-1'
        }
    ],
    invoices: [{ id: 'i1', number: 'RE-2026-0003', date: '2026-12-20T00:00:00.000Z', recipient: 'Example Customer GmbH', recipientIsCompany: true }]
};

async function render(
    answer: FakeAnswer,
    fiscalYear: FiscalYearModel = FISCAL_YEAR_2026
): Promise<[HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('fiscalYear', fiscalYear);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { [DRAFTS_PATH]: answer });
    return [fixture.nativeElement as HTMLElement, requests];
}

describe('FiscalYearDraftsComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
    });

    test('lists the drafts dated inside an open fiscal year, linking those the app says where to record', async () => {
        const [root] = await render({ status: 200, body: toJson(DRAFTS) });

        expect(BookkeepingTestingUtilities.getText(root.querySelector('p'))).toBe(
            'The fiscal year can only be closed once every draft dated inside it is recorded or issued, or deleted.'
        );
        expect([...root.querySelectorAll('li')].map(item => BookkeepingTestingUtilities.getText(item))).toEqual([
            'Expense EO-2026-04 of Example Offices Ltd. from 04/01/2026',
            'Invoice RE-2026-0003 to Example Customer GmbH from 12/20/2026'
        ]);
        expect([...root.querySelectorAll('li a')].map(link => link.getAttribute('href'))).toEqual(['/suppliers/supplier-1']);
    });

    test('says that no draft is dated inside the fiscal year', async () => {
        const [root] = await render({ status: 200, body: { expenses: [], invoices: [] } });

        expect(BookkeepingTestingUtilities.getText(root.querySelector('p'))).toBe('No draft is dated inside the fiscal year.');
        expect(root.querySelector('li')).toBeNull();
    });

    test('says when the drafts couldn\'t be loaded', async () => {
        const [root] = await render({ status: 503 });

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('The drafts couldn\'t be loaded.');
    });

    test('shows nothing for a closed fiscal year, and asks the api nothing', async () => {
        const [root, requests] = await render({ status: 200, body: toJson(DRAFTS) }, FISCAL_YEAR_2025);

        expect(root.textContent.trim()).toBe('');
        expect(requests.some(request => request.request.url.endsWith('/drafts'))).toBe(false);
    });
});