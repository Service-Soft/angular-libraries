import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { provideBankConfig } from '@service-soft/ngx-bank/api';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';
import { ErrorResponseBody } from 'zibri-contract';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, IMPORT_RESULT, toJson } from '../fixtures/bank.fixtures';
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

// chooses the file like the native picker does, and imports it.
async function upload(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<TestRequest> {
    const input: HTMLInputElement | null = root.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [FILE], configurable: true });
    input?.dispatchEvent(new Event('change'));
    await BankTestingUtilities.render(fixture);
    FormTestingUtilities.click(root, 'Import');
    await BankTestingUtilities.render(fixture);
    return TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BANK_BASE_URL}/statements` });
}

describe('StatementUploadComponent', () => {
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

    test('says when the file holds nothing that wasn\'t imported before', async () => {
        const [fixture, root] = await render();

        (await upload(fixture, root)).flush(toJson({ ...IMPORT_RESULT, statements: [], skippedStatementCount: 2, transactionCount: 0 }));
        await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(root.querySelector('p[role="status"]')?.textContent.trim()).toBe('The file holds nothing that wasn\'t imported before.');
        expect(root.querySelector('ui-local-table')).toBeNull();
    });

    test('shows the message of the api when it refuses the file, like for an IBAN without an account', async () => {
        const [fixture, root] = await render();

        const message: string = 'The statement "S-2026-011" is of DE02120300000000202052, which the tenant has no account of.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        (await upload(fixture, root)).flush(body, { status: 409, statusText: 'Conflict' });
        await BankTestingUtilities.settle(fixture, {});

        expect(BankTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe(`Error ${message}`);
        expect(root.querySelector('ui-data-list')).toBeNull();
    });
});