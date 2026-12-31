import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';
import { ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, BUSINESS_ACCOUNT, createCamt, IMPORT_RESULT, RESERVE_ACCOUNT, toJson } from '../fixtures/bank.fixtures';
import { StatementUploadComponent } from './statement-upload.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-statement-upload />',
    imports: [StatementUploadComponent]
})
class HostComponent {}

const FILE: File = new File(['<Document/>'], 'statement-2026-11.xml', { type: 'application/xml' });

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

// chooses a file like the native picker does, and waits for the view to read it.
async function choose(fixture: ComponentFixture<HostComponent>, root: HTMLElement, file: File): Promise<void> {
    const input: HTMLInputElement | null = root.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input?.dispatchEvent(new Event('change'));
    await BankTestingUtilities.render(fixture);
    await BankTestingUtilities.render(fixture);
}

// the select of the account, as people see it.
function findAccount(root: HTMLElement): HTMLElement | null {
    const label: HTMLLabelElement | undefined = [...root.querySelectorAll('label')].find(candidate => candidate.textContent.replace('*', '').trim() === 'Account');
    return root.querySelector(`[role="combobox"][aria-labelledby="${label?.id ?? ''}"]`);
}

// imports the chosen file.
async function upload(fixture: ComponentFixture<HostComponent>, root: HTMLElement, file: File = FILE): Promise<TestRequest> {
    await choose(fixture, root, file);
    FormTestingUtilities.click(root, 'Import');
    await BankTestingUtilities.render(fixture);
    return TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BANK_BASE_URL}/statements` });
}

describe('StatementUploadComponent', () => {
    // the errors the ErrorHandler of the app got.
    let errors: unknown[];

    beforeEach(() => {
        errors = [];
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBankConfig({ baseUrl: BANK_BASE_URL }),
                provideApprovalRequestsConfig({ baseUrl: APPROVAL_REQUESTS_BASE_URL }),
                ErrorHandlerTestingUtilities.provideErrorList(errors)
            ]
        });
    });

    test('imports the file, and shows the statements stored and what was new or imported before', async () => {
        const [fixture, root] = await render();

        const request: TestRequest = await upload(fixture, root);
        expect(request.request.body instanceof FormData && request.request.body.get('file')).toEqual(FILE);
        request.flush(toJson(IMPORT_RESULT));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(root.querySelector('p[role="status"]')?.textContent.trim()).toBe('The file was imported.');
        expect(BankTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe(
            'New statements 1 New transactions 6 Statements imported before 1 Transactions imported before 0'
        );
        expect([...root.querySelectorAll('ui-local-table tbody tr')].map(row => BankTestingUtilities.getText(row))).toEqual([
            'Account Business account (DE89 3704 0044 0532 0130 00) Statement S-2026-011 Period 11/01/2026 – 11/30/2026 '
            + 'Opening balance €10,000.00 Closing balance €37,320.09'
        ]);
    });

    test('shows the upload only once the accounts loaded, so it doesn\'t show and hide again', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        TestBed.tick();
        expect(root.querySelector('input[type="file"], ui-empty-state')).toBeNull();

        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(root.querySelector('input[type="file"]')).not.toBeNull();
    });

    test('says when the tenant has no bank account yet, which no statement can be imported into', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BankTestingUtilities.settle(fixture, { [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } });

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(BankTestingUtilities.getText(root)).toContain('There is no bank account yet.');
        expect(root.querySelector('input[type="file"]')).toBeNull();
    });

    test('shows the account of a CAMT.053 file, which can\'t be chosen until another file is', async () => {
        const [fixture, root] = await render();
        expect(findAccount(root)?.textContent.trim()).toBe('Business account (DE89 3704 0044 0532 0130 00)');

        const request: TestRequest = await upload(fixture, root, new File([createCamt(RESERVE_ACCOUNT.iban)], 'reserve.xml', { type: 'application/xml' }));
        expect(findAccount(root)?.textContent.trim()).toBe('Reserve account (DE02 1203 0000 0000 2020 51)');
        expect(findAccount(root)?.getAttribute('aria-disabled')).toBe('true');
        expect(BankTestingUtilities.getText(root)).toContain('The account the file is of');

        // once imported, the file is gone, and the account can be chosen again
        request.flush(toJson(IMPORT_RESULT));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());
        expect(findAccount(root)?.textContent.trim()).toBe('Business account (DE89 3704 0044 0532 0130 00)');
        expect(findAccount(root)?.getAttribute('aria-disabled')).not.toBe('true');
    });

    test('says which account a file has statements of several of', async () => {
        const [fixture, root] = await render();

        await choose(fixture, root, new File([createCamt(BUSINESS_ACCOUNT.iban, RESERVE_ACCOUNT.iban)], 'both.xml', { type: 'application/xml' }));
        expect(findAccount(root)?.textContent.trim()).toBe('Several accounts');
    });

    test('refuses a file of an IBAN without an account before sending it', async () => {
        const [fixture, root] = await render();

        await choose(fixture, root, new File([createCamt('DE75 5121 0800 1245 1261 99')], 'other.xml', { type: 'application/xml' }));
        FormTestingUtilities.click(root, 'Import');
        await BankTestingUtilities.render(fixture);

        expect(BankTestingUtilities.getText(root)).toContain(
            'The file is of the IBAN DE75 5121 0800 1245 1261 99, which there is no bank account of. Add it under the accounts first.'
        );
        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: `${BANK_BASE_URL}/statements` });
    });

    test('says when the file holds nothing that wasn\'t imported before', async () => {
        const [fixture, root] = await render();

        (await upload(fixture, root)).flush(toJson({ ...IMPORT_RESULT, statements: [], skippedStatementCount: 2, transactionCount: 0 }));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(root.querySelector('p[role="status"]')?.textContent.trim()).toBe('The file holds nothing that wasn\'t imported before.');
        expect(root.querySelector('ui-local-table')).toBeNull();
    });

    test('hands the refusal of the file to the error handler, like for an IBAN without an account', async () => {
        const [fixture, root] = await render();

        const message: string = 'The statement "S-2026-011" is of DE02120300000000202052, which the tenant has no account of.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        (await upload(fixture, root)).flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});

        expect(errors).toEqual([expect.objectContaining({ status: 409, error: body })]);
        expect(root.querySelector('ui-data-list')).toBeNull();
    });
});