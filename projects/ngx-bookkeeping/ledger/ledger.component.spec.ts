import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { FakeAnswer } from 'testing/http';
import { beforeEach, describe, expect, test } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BANK_LEDGER_2026, BOOKKEEPING_BASE_URL, toJson } from '../fixtures/bookkeeping.fixtures';
import { LedgerComponent } from './ledger.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-ledger [accountId]="accountId()" />',
    imports: [LedgerComponent]
})
class HostComponent {
    readonly accountId: InputSignal<string | undefined> = input<string>();
}

const ANSWERS: Record<string, FakeAnswer> = {
    ...BookkeepingTestingUtilities.getBookAnswers(),
    [`GET ${BOOKKEEPING_BASE_URL}/reports/ledger`]: { status: 200, body: toJson(BANK_LEDGER_2026) }
};

async function render(accountId?: string): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('accountId', accountId);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, ANSWERS);
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

describe('LedgerComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
    });

    test('shows what was booked on the account in the fiscal year, each balance with its side', async () => {
        const [, root, requests] = await render(ACCOUNT_IDS.bank);

        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/ledger')?.request.params.toString())
            .toBe(`accountId=${ACCOUNT_IDS.bank}&from=2026-01-01&until=2026-12-31`);
        expect(root.querySelector('table')?.getAttribute('aria-label')).toBe('Ledger of 1200 Bank');
        expect([...root.querySelectorAll('tbody tr, tfoot tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            'Opening balance €0.00',
            '01/01/2026 Entry 1 Opening balances €13,450.00 €13,450.00 Dr Debit',
            '03/01/2026 Entry 2 L-2026-03 Rent March €1,200.00 €12,250.00 Dr Debit',
            '03/05/2026 Entry 3 L-2026-03 Booked on the wrong account €1,200.00 €13,450.00 Dr Debit',
            'Total €14,650.00 €1,200.00',
            'Closing balance €13,450.00 Dr Debit'
        ]);
        // screen readers read the side as a word, instead of its abbreviation
        expect(root.querySelector('tfoot [aria-hidden="true"]')?.textContent).toBe('Dr');
        expect(root.querySelector('tfoot .sr-only')?.textContent).toBe('Debit');
    });

    test('asks for an account before it loads a ledger', async () => {
        const [, root, requests] = await render();

        expect(BookkeepingTestingUtilities.findRequest(requests, 'reports/ledger')).toBeUndefined();
        expect([...root.querySelectorAll('p')].map(paragraph => paragraph.textContent.trim()))
            .toContain('Choose an account to see what was booked on it.');
        expect([...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Download as PDF')?.disabled).toBe(true);
    });

    test('says when the books have no fiscal year yet, without filters', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, {
            ...ANSWERS,
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: [] }
        });

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(BookkeepingTestingUtilities.getText(root)).toContain('The books have no fiscal year yet.');
        expect(root.querySelector('ui-input-select, ui-input-date-range, button')).toBeNull();
    });
});