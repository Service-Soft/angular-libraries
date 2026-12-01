import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';
import { BankAccountModel, ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { ACCOUNTS, APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BUSINESS_ACCOUNT, toJson } from '../fixtures/bank.fixtures';
import { BankAccountsComponent } from './bank-accounts.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-accounts />',
    imports: [BankAccountsComponent]
})
class HostComponent {}

const SAVINGS: BankAccountModel = {
    ...BUSINESS_ACCOUNT,
    id: 'a1000000-0000-4000-8000-000000000003',
    iban: 'AT611904300234573201',
    name: 'Savings',
    currency: 'GBP'
};

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

async function fill(fixture: ComponentFixture<HostComponent>, root: HTMLElement, iban: string): Promise<void> {
    await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'iban'), iban);
    await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'name'), ' Savings ');
    await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'currency'), 'gbp');
    FormTestingUtilities.click(root, 'Add a bank account');
    await BankTestingUtilities.render(fixture);
}

describe('BankAccountsComponent', () => {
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

    test('lists the accounts by name with their IBAN in groups of four', async () => {
        const [, root] = await render();

        expect([...root.querySelectorAll('ui-local-table tbody tr')].map(row => BankTestingUtilities.getText(row))).toEqual([
            // each value after its column, which a phone shows as a card of the row
            'Name Business account IBAN DE89 3704 0044 0532 0130 00 Currency EUR',
            'Name Reserve account IBAN DE02 1203 0000 0000 2020 51 Currency EUR'
        ]);
    });

    test('refuses an IBAN with a typing error without sending it, and says why at the IBAN', async () => {
        const [fixture, root] = await render();

        await fill(fixture, root, 'AT61 1904 3002 3457 3210');

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        const iban: HTMLInputElement | null = FormTestingUtilities.findInput(root, 'iban');
        expect(iban?.validationMessage).toBe('This is no valid IBAN. Check it for a typing error.');
        expect(BankTestingUtilities.getText(root.querySelector('ui-input-string'))).toContain('This is no valid IBAN. Check it for a typing error.');
    });

    test('adds an account with its IBAN as the api stores it, and lists it', async () => {
        const [fixture, root] = await render();

        await fill(fixture, root, 'at61 1904 3002 3457 3201');
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BANK_BASE_URL}/accounts` });
        expect(request.request.body).toEqual({ iban: 'AT611904300234573201', name: 'Savings', currency: 'GBP' });
        request.flush(toJson(SAVINGS));
        await BankTestingUtilities.settle(fixture, {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson([...ACCOUNTS, SAVINGS]) }
        });

        expect(root.querySelector('form p[role="status"]')?.textContent.trim()).toBe('The account Savings was added.');
        expect(root.querySelectorAll('ui-local-table tbody tr')).toHaveLength(3);
        expect(FormTestingUtilities.findInput(root, 'iban')?.value).toBe('');
        expect(FormTestingUtilities.findInput(root, 'currency')?.value).toBe('EUR');
    });

    test('shows the message of the api when it refuses the account', async () => {
        const [fixture, root] = await render();

        await fill(fixture, root, 'DE89 3704 0044 0532 0130 00');
        const message: string = 'The tenant has an account of the IBAN DE89370400440532013000 already.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});

        expect(BankTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe(`Error ${message}`);
    });
});