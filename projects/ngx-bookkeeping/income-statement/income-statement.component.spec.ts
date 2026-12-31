import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { describe, expect, test } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS, INCOME_STATEMENT_2026, STATEMENT_FORMS_2026, toJson } from '../fixtures/bookkeeping.fixtures';
import { IncomeStatementComponent } from './income-statement.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-income-statement />',
    imports: [IncomeStatementComponent]
})
class HostComponent {}

describe('IncomeStatementComponent', () => {
    test('shows the positions of the fiscal year, its expenses negative, beside the ones of the year before', async () => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...BookkeepingTestingUtilities.getBookAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`]: { status: 200, body: toJson(STATEMENT_FORMS_2026) },
            [`GET ${BOOKKEEPING_BASE_URL}/reports/income-statement`]: { status: 200, body: toJson(INCOME_STATEMENT_2026) }
        });
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        // in the form of the income statement that applies, not the one of the balance sheet
        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/income-statement')?.request.params.get('form'))
            .toBe('hgb.income-statement.micro');
        // an income statement covers its fiscal year, which heads its column
        expect([...root.querySelectorAll('thead th')].map(header => header.textContent.trim())).toEqual(['Position', '2026', '2025']);
        expect([...root.querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            'Revenue €1,000.00 €2,000.00',
            // the accounts reported in a position with an amount show below it
            '8400 Revenue 19 % €1,000.00',
            'Other income €0.00 €0.00',
            'Cost of materials €0.00 €0.00',
            'Personnel expenses €0.00 €0.00',
            'Depreciation and amortization €0.00 €0.00',
            'Other expenses €0.00 -€1,050.00',
            'Taxes €0.00 €0.00',
            'Net income or net loss for the year €1,000.00 €950.00'
        ]);

        // a position hides the accounts below it on its button
        const revenue: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>('tbody button')]
            .find(button => button.textContent.trim() === 'Revenue');
        expect(revenue?.getAttribute('aria-expanded')).toBe('true');
        revenue?.click();
        await fixture.whenStable();
        expect(BookkeepingTestingUtilities.getText(root.querySelector('tbody'))).not.toContain('8400 Revenue 19 %');
    });

    test('says why the api refused it, like a fiscal year without its average number of employees', async () => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const message: string = 'The fiscal year from 2026-01-01 to 2026-12-31 needs its averageEmployees.';
        await BookkeepingTestingUtilities.settle(fixture, {
            ...BookkeepingTestingUtilities.getBookAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`]: {
                status: 409,
                body: { status: 409, name: 'ConflictError', message, paragraphs: [message] }
            }
        });

        expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent.trim()).toBe(message);
    });
});