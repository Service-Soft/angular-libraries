import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { DomTestingUtilities } from 'testing/dom';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BankAccountModel, ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { ACCOUNTS, ACCOUNTS_ONE_IN_USE, APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BUSINESS_ACCOUNT, IDS, toJson } from '../fixtures/bank.fixtures';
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

async function render(answers: Record<string, FakeAnswer> = {}): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await BankTestingUtilities.settle(fixture, { ...BankBackendUtilities.getAnswers(), ...answers });
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => BankTestingUtilities.getText(row));
}

// the dialog service renders the dialogs into the body.
function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

// opens the dialog that adds an account, once its fields and the options of the currency are there.
async function open(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<HTMLDialogElement> {
    FormTestingUtilities.click(root, 'Add a bank account');
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const found: HTMLDialogElement | undefined = findDialog();
        if (found?.querySelector('select[name="currency"]') == undefined) {
            throw new Error('The dialog did not open.');
        }
        return found;
    });
    await BankTestingUtilities.render(fixture);
    return dialog;
}

// opens the dialog of an account from its row, once its fields are there.
async function openAccount(fixture: ComponentFixture<HostComponent>, root: HTMLElement, name: string): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root, name).click();
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const found: HTMLDialogElement | undefined = findDialog();
        if (found?.querySelector('ui-input-date input') == undefined) {
            throw new Error('The dialog did not open.');
        }
        return found;
    });
    await BankTestingUtilities.render(fixture);
    return dialog;
}

async function fill(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement, iban: string): Promise<void> {
    await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'iban'), iban);
    await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), ' Savings ');
    await BankTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Currency'), 'GBP – British Pound');
    FormTestingUtilities.click(dialog, 'Save');
    await BankTestingUtilities.render(fixture);
}

describe('BankAccountsComponent', () => {
    const errors: unknown[] = [];
    let removeModalDialogs: () => void;

    beforeEach(() => {
        errors.length = 0;
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBankConfig({ baseUrl: BANK_BASE_URL }),
                provideApprovalRequestsConfig({ baseUrl: APPROVAL_REQUESTS_BASE_URL }),
                { provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }
            ]
        });
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('lists the accounts by name with their IBAN in groups of four, and whether they are closed', async () => {
        const [, root] = await render();

        expect(getRows(root)).toEqual([
            // each value after its column, which a phone shows as a card of the row
            'Name Business account IBAN DE89 3704 0044 0532 0130 00 Currency EUR Status',
            'Name Reserve account IBAN DE02 1203 0000 0000 2020 51 Currency EUR Status'
        ]);
    });

    test('renames an account and closes it in the dialog of its row, which keeps its IBAN and currency', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openAccount(fixture, root, 'Reserve account');
        expect(FormTestingUtilities.getText(dialog, 'h2')).toBe('Change the bank account');
        // grouped in fours, as people read it
        expect([FormTestingUtilities.findInput(dialog, 'iban')?.readOnly, FormTestingUtilities.findInput(dialog, 'iban')?.value])
            .toEqual([true, 'DE02 1203 0000 0000 2020 51']);
        await BankTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Old reserve');
        await BankTestingUtilities.type(fixture, dialog.querySelector('ui-input-date input'), '12/31/2025');
        DomTestingUtilities.findButton(dialog, 'Save').click();

        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne({
            method: 'PATCH',
            url: `${BANK_BASE_URL}/accounts/${IDS.reserve}`
        }));
        expect(request.request.body).toHaveProperty('name', 'Old reserve');
        // the day typed, at its start in the time zone of the browser
        expect(request.request.body).toHaveProperty('closedAt', new Date(2025, 11, 31));
        request.flush(toJson({ ...ACCOUNTS_ONE_IN_USE[1], name: 'Old reserve' }));
        await BankTestingUtilities.settle(fixture, {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson([BUSINESS_ACCOUNT, { ...ACCOUNTS_ONE_IN_USE[1], name: 'Old reserve' }]) }
        });
        await vi.waitFor(() => {
            TestBed.tick();
            expect(getRows(root)[1]).toContain('Name Old reserve');
            expect(getRows(root)[1]).toContain('Status Closed');
        });
    });

    test('opens a closed account again by emptying the day it was closed on', async () => {
        const [fixture, root] = await render({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) } });

        const dialog: HTMLDialogElement = await openAccount(fixture, root, 'Reserve account');
        await BankTestingUtilities.type(fixture, dialog.querySelector('ui-input-date input'), '');
        DomTestingUtilities.findButton(dialog, 'Save').click();

        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne({ method: 'PATCH' }));
        // eslint-disable-next-line unicorn/no-null -- what opens the account again, as the api takes it
        expect(request.request.body).toEqual({ closedAt: null });
        request.flush(toJson(ACCOUNTS[1]));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
    });

    test('refuses an IBAN with a typing error without sending it, and says why at the IBAN', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await open(fixture, root);

        await fill(fixture, dialog, 'AT61 1904 3002 3457 3210');

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(FormTestingUtilities.findInput(dialog, 'iban')?.validationMessage).toBe('This is no valid IBAN. Check it for a typing error.');
        expect(BankTestingUtilities.getText(dialog.querySelector('ui-input-string'))).toContain('This is no valid IBAN. Check it for a typing error.');
    });

    test('adds an account in a dialog, with the currency of the config at first and its IBAN as the api stores it', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await open(fixture, root);
        expect(FormTestingUtilities.getText(dialog, 'h2')).toBe('Add a bank account');
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Currency')?.value).toBe('EUR – Euro');

        await fill(fixture, dialog, 'at61 1904 3002 3457 3201');
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BANK_BASE_URL}/accounts` });
        expect(request.request.body).toEqual({ iban: 'AT611904300234573201', name: 'Savings', currency: 'GBP' });
        request.flush(toJson(SAVINGS));
        await BankTestingUtilities.settle(fixture, {
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson([...ACCOUNTS, SAVINGS]) }
        });

        await vi.waitFor(() => {
            TestBed.tick();
            expect(findDialog()).toBeUndefined();
        });
        expect(getRows(root)).toHaveLength(3);
    });

    test('keeps the dialog open when the api refuses the account, and hands its error to the ErrorHandler', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await open(fixture, root);

        await fill(fixture, dialog, 'DE89 3704 0044 0532 0130 00');
        const message: string = 'The tenant has an account of the IBAN DE89370400440532013000 already.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST' })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(findDialog()).toBe(dialog);
    });
});