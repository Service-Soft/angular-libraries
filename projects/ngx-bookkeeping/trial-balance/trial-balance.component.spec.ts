import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { FakeAnswer } from 'testing/http';
import { beforeEach, describe, expect, test } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS, toJson, TRIAL_BALANCE_2026 } from '../fixtures/bookkeeping.fixtures';
import { TrialBalanceComponent } from './trial-balance.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-trial-balance />',
    imports: [TrialBalanceComponent]
})
class HostComponent {}

const ANSWERS: Record<string, FakeAnswer> = {
    ...BookkeepingTestingUtilities.getBookAnswers(),
    [`GET ${BOOKKEEPING_BASE_URL}/reports/trial-balance`]: { status: 200, body: toJson(TRIAL_BALANCE_2026) }
};

describe('TrialBalanceComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
    });

    test('shows the sums of every account and its balance in the column of its side, with the sums of the api', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, ANSWERS);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/trial-balance')?.request.params.toString())
            .toBe(`fiscalYearId=${FISCAL_YEAR_IDS.year2026}`);
        expect(root.querySelector('table')?.getAttribute('aria-label')).toBe('Trial balance of 2026 until 12/31/2026');
        const rows: string[][] = [...root.querySelectorAll('tbody tr, tfoot tr')]
            .map(row => [...row.querySelectorAll('td, th')].map(cell => cell.textContent.trim()));
        expect(rows).toEqual([
            ['1200', 'Bank', '€14,650.00', '€1,200.00', '€13,450.00', ''],
            ['1400', 'Receivables', '€1,190.00', '€0.00', '€1,190.00', ''],
            ['1776', 'Output tax 19 %', '€0.00', '€190.00', '', '€190.00'],
            ['2900', 'Share capital', '€0.00', '€12,500.00', '', '€12,500.00'],
            ['2970', 'Profit carried forward', '€0.00', '€950.00', '', '€950.00'],
            ['4210', 'Rent', '€1,200.00', '€1,200.00', '', ''],
            ['8400', 'Revenue 19 %', '€0.00', '€1,000.00', '', '€1,000.00'],
            ['Total', '€17,040.00', '€17,040.00', '€14,640.00', '€14,640.00']
        ]);
    });

    test('counts the entries up to the day the user chooses', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, ANSWERS);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        await BookkeepingTestingUtilities.type(fixture, root.querySelector('ui-input-date input'), '06/30/2026');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, ANSWERS);

        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/trial-balance')?.request.params.toString())
            .toBe(`fiscalYearId=${FISCAL_YEAR_IDS.year2026}&until=2026-06-30`);
    });

    test('says when the books have no fiscal year yet, without filters', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, {
            ...ANSWERS,
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: [] }
        });

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(BookkeepingTestingUtilities.getText(root)).toContain('The books have no fiscal year yet.');
        expect(root.querySelector('ui-input-select, ui-input-date, button')).toBeNull();
    });
});