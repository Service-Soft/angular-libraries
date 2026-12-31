import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { FakeAnswer } from 'testing/http';
import { describe, expect, test } from 'vitest';
import { BookkeepingStatementFormChoicesModel, BookkeepingStatementModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BALANCE_SHEET_2026, BALANCE_SHEET_WITH_UNMAPPED, BOOKKEEPING_BASE_URL, FISCAL_YEAR_IDS, STATEMENT_FORMS_2026, toJson } from '../fixtures/bookkeeping.fixtures';
import { BalanceSheetComponent } from './balance-sheet.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-balance-sheet />',
    imports: [BalanceSheetComponent]
})
class HostComponent {}

const FORMS_PATH: string = `fiscal-years/${FISCAL_YEAR_IDS.year2026}/statement-forms`;

function getAnswers(statement: BookkeepingStatementModel, forms: BookkeepingStatementFormChoicesModel): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/${FORMS_PATH}`]: { status: 200, body: toJson(forms) },
        [`GET ${BOOKKEEPING_BASE_URL}/reports/balance-sheet`]: { status: 200, body: toJson(statement) }
    };
}

async function render(
    statement: BookkeepingStatementModel,
    forms: BookkeepingStatementFormChoicesModel = STATEMENT_FORMS_2026
): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(statement, forms));
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

describe('BalanceSheetComponent', () => {
    test('shows the positions by depth with the figures of the year before, the result, and that it is preliminary', async () => {
        const [, root, requests] = await render(BALANCE_SHEET_2026);

        // in the form that applies to the fiscal year
        expect(BookkeepingTestingUtilities.findRequest(requests, FORMS_PATH)).toBeDefined();
        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/balance-sheet')?.request.params.toString())
            .toBe(`fiscalYearId=${FISCAL_YEAR_IDS.year2026}&form=hgb.balance-sheet.micro`);
        expect(root.querySelector('caption')?.textContent.trim()).toBe('Balance sheet');
        expect([...root.querySelectorAll('thead th')].map(header => header.textContent.trim())).toEqual(['Position', '12/31/2026', '12/31/2025']);
        const rows: HTMLTableRowElement[] = [...root.querySelectorAll<HTMLTableRowElement>('tbody tr')];
        expect(rows.slice(0, 3).map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            'Assets €14,640.00 €13,450.00',
            'Fixed assets €0.00 €0.00',
            'Current assets €14,640.00 €13,450.00'
        ]);
        // a position below another is indented, and one with positions below it set apart
        expect(rows[0]?.querySelector('th span.wrap-break-word')?.className).toContain('font-semibold');
        expect(rows[1]?.querySelector('th')?.style.paddingInlineStart).toBe('2rem');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-badge'))).toBe('Preliminary');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('Result of the fiscal year €1,000.00');
        expect(root.querySelector('ui-callout')).toBeNull();
    });

    test('shows the accounts with a balance in none of its positions', async () => {
        const [, root] = await render(BALANCE_SHEET_WITH_UNMAPPED);

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-callout'))).toContain('Accounts without a position');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-callout ui-data-list'))).toBe('1360 Money in transit €120.00');
    });

    test('offers the forms of the api, the one that applies to the fiscal year chosen and marked', async () => {
        const [fixture, root] = await render(BALANCE_SHEET_2026);

        const combobox: HTMLElement | undefined = [...root.querySelectorAll<HTMLElement>('[role="combobox"]')].at(-1);
        expect(combobox?.textContent.trim())
            .toBe('Shortened balance sheet of a micro corporation (§ 266 (1) sentence 4 HGB) (the form of the fiscal year)');
        await BookkeepingTestingUtilities.select(fixture, root, 'Form', 'Balance sheet (§ 266 HGB)');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(BALANCE_SHEET_2026, STATEMENT_FORMS_2026));

        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/balance-sheet')?.request.params.toString())
            .toBe(`fiscalYearId=${FISCAL_YEAR_IDS.year2026}&form=hgb.balance-sheet`);
    });

    test('offers no choice for a statement with a single form', async () => {
        const [, root] = await render(BALANCE_SHEET_2026, {
            ...STATEMENT_FORMS_2026,
            balanceSheet: { applies: 'hgb.balance-sheet', forms: [{ id: 'hgb.balance-sheet', name: 'Balance sheet (§ 266 HGB)' }] }
        });

        // the select of the fiscal year alone
        expect(root.querySelectorAll('[role="combobox"]')).toHaveLength(1);
    });
});