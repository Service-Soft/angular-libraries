import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, IDS } from '../fixtures/bank.fixtures';
import { BankStatementsComponent } from './bank-statements.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-statements />',
    imports: [BankStatementsComponent]
})
class HostComponent {}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getRows(table: Element | null | undefined): string[] {
    return [...table?.querySelectorAll('tbody tr') ?? []].map(row => BankTestingUtilities.getText(row));
}

describe('BankStatementsComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBankConfig({ baseUrl: BANK_BASE_URL }),
                provideApprovalRequestsConfig({ baseUrl: APPROVAL_REQUESTS_BASE_URL })
            ]
        });
    });

    test('lists the statements of the first account, the latest period first, with their balances', async () => {
        const [, root, requests] = await render();

        const [statements] = BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/statements`);
        expect(statements?.request.params.toString()).toBe(`page=1&limit=20&accountId=${IDS.business}`);
        expect(getRows(root.querySelector('ui-table'))).toEqual([
            // each value after its column, which a phone shows as a card of the row
            'Statement S-2026-011 Period 11/01/2026 – 11/30/2026 Opening balance €10,000.00 Closing balance €37,320.09 Imported 11/30/2026',
            'Statement S-2026-010 Period 10/01/2026 – 10/31/2026 Opening balance €8,000.00 Closing balance €10,000.00 Imported 10/31/2026'
        ]);
    });

    test('shows a statement opened from the table with its file and the transactions first imported with it', async () => {
        const [fixture, root] = await render();

        FormTestingUtilities.click(root.querySelector('ui-table') ?? root, 'S-2026-011');
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        const [transactions] = BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/transactions`);
        expect(transactions?.request.params.toString()).toBe(`page=1&limit=20&statementId=${IDS.statement11}`);
        const section: HTMLElement | null = root.querySelector('section');
        expect(section?.querySelector('ui-heading')?.textContent.trim()).toBe('Statement S-2026-011');
        expect(document.activeElement).toBe(section?.querySelector('ui-heading'));
        expect(BankTestingUtilities.getText(section?.querySelector('ui-data-list'))).toBe(
            'Period 11/01/2026 – 11/30/2026 Opening balance €10,000.00 Closing balance €37,320.09 Imported 11/30/2026 '
            + 'Format camt.053.001.08 File statement-2026-11.xml'
        );
        const table: Element | null | undefined = section?.querySelector('ui-table');
        expect(getRows(table)).toHaveLength(6);
        expect(getRows(table)[0]).toBe('Booking date 11/30/2026 Counterparty Payment reference Account fee November Amount -€9.90');
    });

    test('says when the tenant has no bank account yet', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BankTestingUtilities.settle(fixture, { [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } });

        expect(BankTestingUtilities.getText(fixture.nativeElement as HTMLElement)).toContain('There is no bank account yet.');
    });

    test('says when the statements couldn\'t be loaded', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BankTestingUtilities.settle(fixture, {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/statements`]: { status: 503 }
        });

        expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent.trim()).toBe('The bank data couldn\'t be loaded.');
    });
});