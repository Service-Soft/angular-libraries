import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { FakeAnswer } from 'testing/http';
import { beforeEach, describe, expect, test } from 'vitest';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { ACCOUNTS_ONE_IN_USE, BANK_BASE_URL, IDS, toJson } from '../fixtures/bank.fixtures';
import { BankBalancesComponent } from './bank-balances.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-balances />',
    imports: [BankBalancesComponent]
})
class HostComponent {}

async function render(answers: Record<string, FakeAnswer> = BankBackendUtilities.getAnswers()): Promise<[HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, answers);
    return [fixture.nativeElement as HTMLElement, requests];
}

function getBalances(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-metric, .grid > div')].map(balance => BankTestingUtilities.getText(balance));
}

describe('BankBalancesComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBankConfig({ baseUrl: BANK_BASE_URL })]
        });
    });

    test('shows the balance the latest statement of each account closes with, and the day of it', async () => {
        const [root, requests] = await render();

        expect(getBalances(root)).toEqual(['Business account €37,320.09 as of 11/30/2026', 'Reserve account No statement imported yet']);
        // only the latest statement of an account is loaded
        expect(requests.filter(request => request.request.url === `${BANK_BASE_URL}/statements`).map(request => request.request.params.get('limit')))
            .toEqual(['1', '1']);
    });

    test('leaves out a closed account', async () => {
        const [root] = await render({
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) }
        });

        expect(getBalances(root)).toEqual(['Business account €37,320.09 as of 11/30/2026']);
    });

    test('says when the balances couldn\'t be loaded', async () => {
        const [root] = await render({
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/statements?accountId=${IDS.reserve}`]: { status: 503 }
        });

        expect(root.querySelector('[role="alert"]')?.textContent.trim()).toBe('The bank data couldn\'t be loaded.');
    });
});