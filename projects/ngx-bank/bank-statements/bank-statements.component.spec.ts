import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, ErrorHandler } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { BankFileUtilities, provideBankConfig } from '@service-soft/ngx-bank/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, MockInstance, test, vi } from 'vitest';

import { BankBackendUtilities } from '../fixtures/bank-backend.utilities';
import { BankTestingUtilities } from '../fixtures/bank-testing.utilities';
import { ACCOUNTS_ONE_IN_USE, APPROVAL_REQUESTS_BASE_URL, BANK_BASE_URL, IDS, toJson } from '../fixtures/bank.fixtures';
import { BankStatementsComponent } from './bank-statements.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-bank-statements />',
    imports: [BankStatementsComponent]
})
class HostComponent {}

const STATEMENTS_URL: string = `${BANK_BASE_URL}/statements`;

async function render(answers: Record<string, FakeAnswer> = BankBackendUtilities.getAnswers()): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getRows(table: Element | null | undefined): string[] {
    return [...table?.querySelectorAll('tbody tr') ?? []].map(row => BankTestingUtilities.getText(row));
}

// the dialog service renders the dialogs into the body.
function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

// a filter is only sent once the user stopped choosing
async function waitForFilter(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 350));
}

describe('BankStatementsComponent', () => {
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

    test('lists the statements of every account, the latest period first, with their account while two are in use', async () => {
        const [, root, requests] = await render();

        const [statements] = BankTestingUtilities.findRequests(requests, STATEMENTS_URL);
        expect(statements?.request.params.toString()).toBe('page=1&limit=20');
        expect(getRows(root.querySelector('ui-table'))).toEqual([
            // each value after its column, which a phone shows as a card of the row
            'Statement S-2026-011 Account Business account Period 11/01/2026 – 11/30/2026 '
            + 'Opening balance €10,000.00 Closing balance €37,320.09 Imported 11/30/2026',
            'Statement S-2026-010 Account Business account Period 10/01/2026 – 10/31/2026 '
            + 'Opening balance €8,000.00 Closing balance €10,000.00 Imported 10/31/2026'
        ]);
    });

    test('filters the statements by the account chosen in the filter of its column', async () => {
        const [fixture, root] = await render();

        await BankTestingUtilities.select(fixture, root, 'Filter Account', 'Reserve account (DE02 1203 0000 0000 2020 51)');
        await waitForFilter();
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        expect(BankTestingUtilities.findRequests(requests, STATEMENTS_URL).at(-1)?.request.params.toString())
            .toBe(`page=1&limit=20&accountId=${IDS.reserve}`);
        expect(getRows(root.querySelector('ui-table'))).toEqual(['Nothing found.']);
    });

    test('leaves out the account while only one is in use, as it tells nothing apart', async () => {
        const [, root] = await render({
            ...BankBackendUtilities.getAnswers(),
            [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS_ONE_IN_USE) }
        });

        expect(getRows(root.querySelector('ui-table'))[0]).toBe(
            'Statement S-2026-011 Period 11/01/2026 – 11/30/2026 Opening balance €10,000.00 Closing balance €37,320.09 Imported 11/30/2026'
        );
        expect(BankTestingUtilities.getText(root.querySelector('thead'))).not.toContain('Account');
    });

    test('opens a statement in a dialog with its account, its file and the transactions first imported with it', async () => {
        const [fixture, root] = await render();

        root.querySelector<HTMLElement>('tbody tr td:nth-child(2)')?.click();
        const dialog: HTMLDialogElement = await vi.waitFor(() => {
            TestBed.tick();
            const found: HTMLDialogElement | undefined = findDialog();
            if (found == undefined) {
                throw new Error('The dialog did not open.');
            }
            return found;
        });
        const requests: TestRequest[] = await BankTestingUtilities.settle(fixture, BankBackendUtilities.getAnswers());

        const [transactions] = BankTestingUtilities.findRequests(requests, `${BANK_BASE_URL}/transactions`);
        expect(transactions?.request.params.toString()).toBe(`page=1&limit=20&statementId=${IDS.statement11}`);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Statement S-2026-011');
        expect(BankTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe(
            'Account Business account (DE89 3704 0044 0532 0130 00) Period 11/01/2026 – 11/30/2026 Opening balance €10,000.00 '
            + 'Closing balance €37,320.09 Imported 11/30/2026 Format camt.053.001.08 File statement-2026-11.xml'
        );
        const rows: string[] = getRows(dialog.querySelector('ui-table'));
        expect(rows).toHaveLength(6);
        expect(rows[0]).toBe('Booking date 11/30/2026 Counterparty Payment reference Account fee November Amount -€9.90');

        // the file downloads by the name the api gives it
        const save: MockInstance<typeof BankFileUtilities.save> = vi.spyOn(BankFileUtilities, 'save').mockImplementation(() => undefined);
        dialog.querySelector<HTMLButtonElement>('ui-data-list button')?.click();
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'GET', url: `${STATEMENTS_URL}/${IDS.statement11}/file` })
            .flush(new Blob(['<Document />'], { type: 'application/xml' }), {
                headers: { 'content-disposition': 'attachment; filename="statement-2026-11.xml"' }
            });
        await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
        expect(save.mock.calls[0]?.[0].name).toBe('statement-2026-11.xml');
        expect(save.mock.calls[0]?.[0].content).toBeInstanceOf(Blob);
        save.mockRestore();
    });

    test('lists the statements and opens one with the config of its route, over the one of the app', async () => {
        const sectionUrl: string = '/api/section/bank';
        // the answers of the fixtures, at the url of the route
        const answers: Record<string, FakeAnswer> = Object.fromEntries(Object.entries(BankBackendUtilities.getAnswers())
            .map(([key, answer]) => [key.replace(BANK_BASE_URL, sectionUrl), answer]));
        TestBed.configureTestingModule({
            providers: [provideRouter([{ path: 'section', providers: [provideBankConfig({ baseUrl: sectionUrl })], component: BankStatementsComponent }])]
        });
        const harness: RouterTestingHarness = await RouterTestingHarness.create();
        await harness.navigateByUrl('/section');
        const listed: TestRequest[] = await BankTestingUtilities.settle(harness.fixture, answers);
        const root: HTMLElement = harness.fixture.nativeElement as HTMLElement;

        expect(BankTestingUtilities.findRequests(listed, `${sectionUrl}/statements`)).toHaveLength(1);
        expect(getRows(root.querySelector('ui-table'))).toHaveLength(2);

        // the transactions of the dialog load with the BankService of the route as well
        root.querySelector<HTMLElement>('tbody tr td:nth-child(2)')?.click();
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findDialog()).toBeDefined();
        });
        const opened: TestRequest[] = await BankTestingUtilities.settle(harness.fixture, answers);
        expect(BankTestingUtilities.findRequests(opened, `${sectionUrl}/transactions`)).toHaveLength(1);
        expect(getRows(findDialog()?.querySelector('ui-table'))).toHaveLength(6);
    });

    test('says when the tenant has no bank account yet, without a table', async () => {
        const [, root] = await render({ [`GET ${BANK_BASE_URL}/accounts`]: { status: 200, body: [] } });

        expect(BankTestingUtilities.getText(root)).toContain('There is no bank account yet.');
        expect(root.querySelector('ui-table')).toBeNull();
    });

    test('hands a failure to load the statements to the ErrorHandler, and the table says they couldn\'t be loaded', async () => {
        const [, root] = await render({ ...BankBackendUtilities.getAnswers(), [`GET ${STATEMENTS_URL}`]: { status: 503 } });

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(BankTestingUtilities.getText(root.querySelector('ui-table'))).toContain('couldn\'t be loaded');
    });

    test('still lists the statements when the accounts couldn\'t be loaded, without their account', async () => {
        const [, root] = await render({ ...BankBackendUtilities.getAnswers(), [`GET ${BANK_BASE_URL}/accounts`]: { status: 503 } });

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(getRows(root.querySelector('ui-table'))).toHaveLength(2);
        expect(BankTestingUtilities.getText(root.querySelector('thead'))).not.toContain('Account');
    });
});