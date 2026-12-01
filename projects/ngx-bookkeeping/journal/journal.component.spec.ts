import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody, JournalEntryDetailsModel, JournalEntryPageModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, ENTRIES, ENTRY_IDS, ENTRY_PAGE_2026, FISCAL_YEAR_IDS, INVOICE_REVERSAL, toJson } from '../fixtures/bookkeeping.fixtures';
import { JournalComponent } from './journal.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-journal />',
    imports: [JournalComponent]
})
class HostComponent {}

const ENTRIES_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/entries`;

function getAnswers(page: JournalEntryPageModel = ENTRY_PAGE_2026): Record<string, FakeAnswer> {
    return { ...BookkeepingTestingUtilities.getBookAnswers(), [ENTRIES_PATH]: { status: 200, body: toJson(page) } };
}

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getEntries(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('ngx-journal-entry')];
}

function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? undefined;
}

// presses the button that reverses an entry, and waits for the dialog it opens.
async function openReversal(root: HTMLElement, sequence: number): Promise<HTMLDialogElement> {
    root.querySelector<HTMLButtonElement>(`button[aria-label="Reverse entry ${sequence}"]`)?.click();
    return await vi.waitFor(() => {
        TestBed.tick();
        const dialog: HTMLDialogElement | undefined = findDialog();
        if (dialog == undefined) {
            throw new Error('No dialog opened.');
        }
        return dialog;
    });
}

describe('JournalComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('shows the first page of the entries of the fiscal year of today with their lines, the reversals next to their entries', async () => {
        const [, root, requests] = await render();

        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString())
            .toBe(`page=1&limit=20&fiscalYearId=${FISCAL_YEAR_IDS.year2026}`);
        expect(getEntries(root).map(entry => BookkeepingTestingUtilities.getText(entry.querySelector('div')))).toEqual([
            'Entry 1 Opening balances Reverse',
            'Entry 2 Rent March Reversed by entry 3',
            'Entry 3 Booked on the wrong account Reverses entry 2',
            'Entry 4 Invoice RE-2026-0001 to Example Ltd. Reverse'
        ]);
        const invoice: HTMLElement | undefined = getEntries(root)[3];
        // the days in the language of the app, like the date inputs, whose empty period holds no example date
        expect(BookkeepingTestingUtilities.getText(invoice?.querySelector('dl'))).toBe('Posting date 03/10/2026 Document date 03/09/2026 Document number RE-2026-0001');
        expect([...root.querySelectorAll<HTMLInputElement>('ui-input-date-range input')].map(input => input.placeholder))
            .toEqual(['MM/DD/YYYY', 'MM/DD/YYYY']);
        expect(invoice?.querySelector('table')?.getAttribute('aria-label')).toBe('Lines of entry 4');
        expect([...invoice?.querySelectorAll('tbody tr') ?? []].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            '1400 Receivables €1,190.00',
            '8400 Revenue 19 % €1,000.00',
            '1776 Output tax 19 % €190.00'
        ]);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('Debits of the period €17,040.00 Credits of the period €17,040.00');
    });

    test('marks an entry the api names as reversed by an entry on another page, and offers no reversal of it', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const [, , , invoice] = ENTRIES;
        const page: JournalEntryPageModel = {
            ...ENTRY_PAGE_2026,
            items: invoice == undefined ? [] : [{ ...invoice, reversedByEntryId: ENTRY_IDS.invoiceReversal }],
            totalAmount: 21
        };
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(getEntries(root).map(entry => BookkeepingTestingUtilities.getText(entry.querySelector('div')))).toEqual([
            'Entry 4 Invoice RE-2026-0001 to Example Ltd. Reversed'
        ]);
        expect(root.querySelector('button[aria-label="Reverse entry 4"]')).toBeNull();
    });

    test('has the api filter the entries by the account and the period, and page them, with the sums of the account', async () => {
        const [fixture, root] = await render();

        await BookkeepingTestingUtilities.choose(fixture, root.querySelector('ui-input-autocomplete input'), '1400 Receivables');
        const invoice: JournalEntryDetailsModel[] = ENTRIES.slice(3);
        const receivables: JournalEntryPageModel = { items: invoice, totalAmount: 21, debit: '1190', credit: '0' };
        let requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(receivables));
        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString())
            .toBe(`page=1&limit=20&fiscalYearId=${FISCAL_YEAR_IDS.year2026}&accountId=${ACCOUNT_IDS.receivables}`);
        expect(getEntries(root).map(entry => entry.querySelector('span')?.textContent)).toEqual(['Entry 4']);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('Debits of the period €1,190.00 Credits of the period €0.00');

        root.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')?.click();
        requests = await BookkeepingTestingUtilities.settle(fixture, getAnswers(receivables));
        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.get('page')).toBe('2');

        const [start, end] = root.querySelectorAll<HTMLInputElement>('ui-input-date-range input');
        await BookkeepingTestingUtilities.type(fixture, start, '03/01/2026');
        await BookkeepingTestingUtilities.type(fixture, end, '03/31/2026');
        requests = await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...receivables, totalAmount: 1 }));
        // another filter starts over on the first page
        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString()).toBe(
            `page=1&limit=20&fiscalYearId=${FISCAL_YEAR_IDS.year2026}&from=2026-03-01&until=2026-03-31&accountId=${ACCOUNT_IDS.receivables}`
        );
    });

    test('shows the message of the api when it refuses the filters', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const message: string = 'The books have no account 9f8e7d6c.';
        const body: ErrorResponseBody = { status: 400, name: 'BadRequestError', message, paragraphs: [message] };
        await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(), [ENTRIES_PATH]: { status: 400, body } });

        expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent.trim()).toBe('The books couldn\'t be loaded.');
    });

    test('reverses an entry on the day and with the reason of the dialog, and shows the reversal next to it', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openReversal(root, 4);
        expect(dialog.querySelector('h2')?.textContent).toBe('Reverse entry 4?');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'postingDate'), '03/12/2026');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'reason'), ' Wrong customer ');
        FormTestingUtilities.click(dialog, 'Reverse');
        TestBed.tick();
        const reversal: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/reversal` });
        expect(toJson(reversal.request.body)).toEqual({ postingDate: '2026-03-12T00:00:00.000Z', text: 'Wrong customer' });
        reversal.flush(toJson(INVOICE_REVERSAL));

        // the journal loads again, with the reversal
        const reversed: JournalEntryDetailsModel[] = ENTRIES.map(details => {
            return details.entry.id === ENTRY_IDS.invoice ? { ...details, reversedByEntryId: ENTRY_IDS.invoiceReversal } : details;
        });
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers({
            items: [...reversed, INVOICE_REVERSAL],
            totalAmount: ENTRIES.length + 1,
            debit: '18230',
            credit: '18230'
        }));
        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')).toBeDefined();
        expect(findDialog()).toBeUndefined();
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('Entry 4 was reversed by entry 5.');
        expect(BookkeepingTestingUtilities.getText(getEntries(root)[3]?.querySelector('div'))).toBe('Entry 4 Invoice RE-2026-0001 to Example Ltd. Reversed by entry 5');
    });

    test('keeps the dialog open with the message of the api when it refuses the reversal', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openReversal(root, 1);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'reason'), 'Wrong amount');
        FormTestingUtilities.click(dialog, 'Reverse');
        TestBed.tick();
        const message: string = 'The posting day 2026-11-25 falls into no open fiscal year.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne(({ method }) => method === 'POST').flush(body, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(findDialog()).toBe(dialog);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('[role="alert"]'))).toBe(`Error ${message}`);
        TestBed.inject(HttpTestingController).expectNone(({ method, url }) => method === 'GET' && url === `${BOOKKEEPING_BASE_URL}/entries`);
    });

    test('neither reverses without a reason nor after cancelling', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openReversal(root, 4);
        FormTestingUtilities.click(dialog, 'Reverse');
        await fixture.whenStable();
        expect(findDialog()).toBe(dialog);
        FormTestingUtilities.click(dialog, 'Cancel');
        await fixture.whenStable();

        expect(findDialog()).toBeUndefined();
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
    });

    test('says when the books couldn\'t be loaded', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, {
            ...BookkeepingTestingUtilities.getBookAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 503 }
        });

        expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent.trim()).toBe('The books couldn\'t be loaded.');
    });
});
