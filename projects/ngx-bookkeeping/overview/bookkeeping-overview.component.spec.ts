import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS, MONTHLY_RESULTS_2026, toJson } from '../fixtures/bookkeeping.fixtures';
import { BookkeepingOverviewComponent } from './bookkeeping-overview.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bookkeeping-overview />',
    imports: [BookkeepingOverviewComponent]
})
class HostComponent {}

async function render(): Promise<[TestRequest[], HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/reports/monthly-results`]: { status: 200, body: toJson(MONTHLY_RESULTS_2026) }
    });
    return [requests, fixture.nativeElement as HTMLElement];
}

function getMetrics(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-metric')].map(metric => BookkeepingTestingUtilities.getText(metric));
}

describe('BookkeepingOverviewComponent', () => {
    // the overview shows the month of today, which is one of the fixtures
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-04-15T12:00:00.000Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('shows the sums of the fiscal year of today and the result of the month of today', async () => {
        const [requests, root] = await render();

        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/monthly-results')?.request.params.get('fiscalYearId'))
            .toBe(FISCAL_YEAR_IDS.year2026);
        expect(getMetrics(root)).toEqual([
            'Revenue €14,500.00 Fiscal year 2026',
            'Expenses €7,350.00 Fiscal year 2026',
            'Result €7,150.00 Fiscal year 2026',
            'Result this month -€300.00 April 2026'
        ]);
    });

    test('shows the revenue and the expenses of each month as a chart', async () => {
        const [, root] = await render();

        expect(root.querySelector('svg[role="group"]')?.getAttribute('aria-label')).toBe('Revenue and expenses 2026');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-bar-chart thead'))).toBe('Month Revenue Expenses');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-bar-chart tbody tr'))).toBe('Jan €1,200.00 €400.00');
    });

    test('leaves out the result of the month of today for a fiscal year without it', async () => {
        vi.setSystemTime(new Date('2027-02-01T12:00:00.000Z'));
        const [, root] = await render();

        // the latest fiscal year shows, as none holds today
        expect(getMetrics(root)).toHaveLength(3);
    });
});