import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Service } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookkeepingDayUtilities, BookkeepingFile, BookkeepingFileUtilities, BookkeepingSourceDocument, BookkeepingSourceDocumentService, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody, JournalEntryDetailsModel, JournalEntryModel, JournalEntryPageModel, JournalEntryReceiptModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, createGoodsAbroadPage, DELIVERY_PROOF, DRAFT_EXPENSE, ENTRIES, ENTRY_IDS, ENTRY_PAGE_2026, EXPENSE_IDS, FISCAL_YEARS, INVOICE_REVERSAL, ORDER_RECEIPT, POSTING_RULE_SET_2026, RECORDED_EXPENSE, toJson, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { JournalComponent } from './journal.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-journal canPost />',
    imports: [JournalComponent]
})
class HostComponent {}

@Component({
    selector: 'ngx-reading-host',
    template: '<ngx-journal />',
    imports: [JournalComponent]
})
class ReadingHostComponent {}

const ENTRIES_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/entries`;

const RECEIPT_ID: string = '5c4b3a29-1807-4f6e-9d5c-4b3a29180700';

function getAnswers(page: JournalEntryPageModel = ENTRY_PAGE_2026): Record<string, FakeAnswer> {
    return { ...BookkeepingTestingUtilities.getBookAnswers(), [ENTRIES_PATH]: { status: 200, body: toJson(page) } };
}

// the answers for books with a VAT method, whose posting rules an entry says its VAT by.
function getVatAnswers(): Record<string, FakeAnswer> {
    return {
        ...getAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/settings`]: { status: 200, body: toJson(VAT_SETTINGS) },
        [`GET ${BOOKKEEPING_BASE_URL}/posting-rule-sets`]: { status: 200, body: toJson([POSTING_RULE_SET_2026]) },
        [`GET ${BOOKKEEPING_BASE_URL}/vat-purchase-accounts`]: { status: 200, body: toJson(VAT_PURCHASE_ACCOUNTS) },
        [`GET ${BOOKKEEPING_BASE_URL}/vat-payment-accounts`]: { status: 200, body: toJson(VAT_PAYMENT_ACCOUNTS) }
    };
}

async function render(answers: Record<string, FakeAnswer> = getAnswers()): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getEntries(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('ngx-journal-entry')];
}

function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? undefined;
}

// presses the button that reverses an entry, and waits for the form it opens, which loads its fields first.
async function openReversal(fixture: ComponentFixture<HostComponent>, root: HTMLElement, sequence: number): Promise<HTMLDialogElement> {
    root.querySelector<HTMLButtonElement>(`button[aria-label="Reverse entry ${sequence}"]`)?.click();
    return await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        const dialog: HTMLDialogElement | undefined = findDialog();
        if (dialog == undefined || FormTestingUtilities.findInput(dialog, 'text') == undefined) {
            throw new Error('The form did not open.');
        }
        return dialog;
    });
}

/**
 * What a line of the spec types: its account and its amounts.
 */
type TypedLine = [account: string, debit: string, credit: string];

// presses the button that posts an entry, and waits for the form it opens, which loads its code, its fields and the
// accounts first.
async function openEntryForm(
    fixture: ComponentFixture<HostComponent>,
    root: HTMLElement,
    answers: Record<string, FakeAnswer> = getAnswers()
): Promise<HTMLDialogElement> {
    FormTestingUtilities.click(root, 'New entry');
    return await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.settle(fixture, answers);
        const dialog: HTMLDialogElement | undefined = findDialog();
        if (dialog == undefined || getLines(dialog).length === 0) {
            throw new Error('The form did not open.');
        }
        return dialog;
    });
}

function getLines(dialog: HTMLDialogElement): HTMLElement[] {
    // the rows of the lines, each with its fields, the button that removes it and its problem
    return [...dialog.querySelectorAll<HTMLElement>('ngx-entity-form-array [data-entity-form-key]')]
        .filter(row => /^lines\.\d+$/.test(row.dataset['entityFormKey'] ?? ''));
}

// what each field of the VAT of the entry shows, by its label, empty while the form doesn't ask for it.
function getVat(dialog: HTMLDialogElement): string {
    return BookkeepingTestingUtilities.getText(dialog.querySelector('ngx-journal-entry-vat-field [role="status"]'));
}

// fills in the text and the lines like a user does, an empty amount left as it is.
async function fill(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement, lines: TypedLine[]): Promise<void> {
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'text'), 'Rent April');
    for (const [index, [account, debit, credit]] of lines.entries()) {
        if (getLines(dialog).length <= index) {
            FormTestingUtilities.click(dialog, 'Add a line');
            // the new line loads the accounts it offers
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        }
        const line: HTMLElement | undefined = getLines(dialog)[index];
        await BookkeepingTestingUtilities.choose(fixture, line?.querySelector('ui-input-select input[role="combobox"]'), account);
        const [debitInput, creditInput] = [...line?.querySelectorAll<HTMLInputElement>('ui-input-number input') ?? []];
        if (debit) {
            await BookkeepingTestingUtilities.type(fixture, debitInput, debit);
        }
        if (credit) {
            await BookkeepingTestingUtilities.type(fixture, creditInput, credit);
        }
    }
}

// posts the entry, and answers the question before posting, which a valid entry asks.
async function post(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement, answer: 'Post entry' | 'Back to editing'): Promise<void> {
    FormTestingUtilities.click(dialog, 'Post entry');
    const question: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = findDialog();
        if (opened == undefined || opened === dialog) {
            throw new Error('No question yet.');
        }
        return opened;
    });
    expect(FormTestingUtilities.getText(question, 'h2')).toBe('Post this entry?');
    FormTestingUtilities.click(question, answer);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

describe('JournalComponent', () => {
    let removeModalDialogs: () => void;

    // the refusals of the api the ErrorHandler got
    let errors: unknown[];

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        errors = [];
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                ErrorHandlerTestingUtilities.provideErrorList(errors)
            ]
        });
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('shows the first page of the entries of the period of the fiscal year of today with their lines, the reversals next to their entries', async () => {
        const [, root, requests] = await render();

        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString())
            .toBe('page=1&limit=20&from=2026-01-01&until=2026-12-31&order=DESC');
        expect(getEntries(root).map(entry => BookkeepingTestingUtilities.getText(entry.querySelector('div')))).toEqual([
            'Entry 1 Opening balances Reverse',
            'Entry 2 Rent March Reversed by entry 3',
            'Entry 3 Booked on the wrong account Reverses entry 2',
            'Entry 4 Invoice RE-2026-0001 to Example Ltd. Reverse'
        ]);
        const invoice: HTMLElement | undefined = getEntries(root)[3];
        // the days in the language of the app, like the date inputs of the period
        expect(BookkeepingTestingUtilities.getText(invoice?.querySelector('dl'))).toBe('Posting date 03/10/2026 Document date 03/09/2026 Document number RE-2026-0001');
        expect([...root.querySelectorAll<HTMLInputElement>('ui-input-date-range input')].map(input => input.value))
            .toEqual(['01/01/2026', '12/31/2026']);
        // the journal has no choice of the fiscal year, only the period
        expect([...root.querySelectorAll('ui-input-select label')].map(label => label.textContent.trim())).toEqual(['Account']);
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

        expect(getEntries(root).map(entry => BookkeepingTestingUtilities.getText(entry.querySelector('div')))).toEqual(['Entry 4 Invoice RE-2026-0001 to Example Ltd. Reversed']);
        expect(root.querySelector('button[aria-label="Reverse entry 4"]')).toBeNull();
    });

    test('has the api filter the entries by the account and the period, and page them, with the sums of the account', async () => {
        const [fixture, root] = await render();

        await BookkeepingTestingUtilities.choose(fixture, root.querySelector('ui-input-select input[role="combobox"]'), '1400 Receivables');
        const invoice: JournalEntryDetailsModel[] = ENTRIES.slice(3);
        const receivables: JournalEntryPageModel = { items: invoice, totalAmount: 21, debit: '1190', credit: '0' };
        let requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(receivables));
        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString())
            .toBe(`page=1&limit=20&from=2026-01-01&until=2026-12-31&accountId=${ACCOUNT_IDS.receivables}&order=DESC`);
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
            `page=1&limit=20&from=2026-03-01&until=2026-03-31&accountId=${ACCOUNT_IDS.receivables}&order=DESC`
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

        const dialog: HTMLDialogElement = await openReversal(fixture, root, 4);
        expect(dialog.querySelector('h2')?.textContent).toBe('Reverse entry 4?');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'postingDate'), '03/12/2026');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'text'), ' Wrong customer ');
        FormTestingUtilities.click(dialog, 'Reverse');
        const reversal: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/reversal` }));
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

    test('keeps the dialog open when the api refuses the reversal, whose message goes to the ErrorHandler', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openReversal(fixture, root, 1);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'text'), 'Wrong amount');
        FormTestingUtilities.click(dialog, 'Reverse');
        const message: string = 'The posting day 2026-11-25 falls into no open fiscal year.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        const reversal: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController).expectOne(({ method }) => method === 'POST'));
        reversal.flush(body, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(findDialog()).toBe(dialog);
        expect(ErrorResponseUtilities.findMessage(errors.at(-1))).toBe(message);
        TestBed.inject(HttpTestingController).expectNone(({ method, url }) => method === 'GET' && url === `${BOOKKEEPING_BASE_URL}/entries`);
    });

    test('neither reverses without a reason nor after cancelling', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openReversal(fixture, root, 4);
        FormTestingUtilities.click(dialog, 'Reverse');
        await fixture.whenStable();
        expect(findDialog()).toBe(dialog);
        FormTestingUtilities.click(dialog, 'Cancel');
        await fixture.whenStable();

        expect(findDialog()).toBeUndefined();
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
    });

    test('opens the form that posts an entry in a dialog, with two empty lines, which cancelling closes', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('New entry');
        expect(getLines(dialog)).toHaveLength(2);
        // the rule waits for the lines, which the empty ones don't give it yet
        expect(errors).toEqual([]);
        // an entry has two lines at least
        expect(getLines(dialog).map(line => line.querySelector('button[aria-label^="Remove"]')?.closest('[hidden]') != undefined)).toEqual([true, true]);

        FormTestingUtilities.click(dialog, 'Cancel');
        await BookkeepingTestingUtilities.render(fixture);
        expect(findDialog()).toBeUndefined();
    });

    test('posts nothing while the user doesn\'t confirm the entry, which is only reversed afterwards', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);
        await fill(fixture, dialog, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1200']]);

        await post(fixture, dialog, 'Back to editing');

        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` });
        expect(findDialog()).toBe(dialog);
        expect(FormTestingUtilities.findInput(dialog, 'text')?.value).toBe('Rent April');
    });

    test('shows the sums of both sides and their difference while the user types, with the open accounts to choose', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);

        await fill(fixture, dialog, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1000']]);

        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe('Debits €1,200.00 Credits €1,000.00 Difference €200.00');
        // a closed account takes no postings, so it is no option
        const options: string[] = [...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim());
        expect(options).not.toContain('4211 Rent of the old office');
    });

    test('refuses an unbalanced entry without sending it, and says why below the fields', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);
        await fill(fixture, dialog, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1000']]);

        FormTestingUtilities.click(dialog, 'Post entry');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(findDialog()).toBe(dialog);
        const problem: HTMLElement | null = dialog.querySelector('ui-callout');
        expect(BookkeepingTestingUtilities.getText(problem)).toContain('The debits and the credits differ by €200.00. An entry is posted once both are equal.');
        expect(document.activeElement).toBe(problem);
    });

    test('refuses a line with an amount on both sides', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);
        await fill(fixture, dialog, [['4210 Rent', '1200', '1200'], ['1200 Bank', '', '1200']]);

        FormTestingUtilities.click(dialog, 'Post entry');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(BookkeepingTestingUtilities.getText(getLines(dialog)[0])).toContain('Enter either a debit or a credit, not both.');
    });

    test('posts a balanced entry with its amounts in the minor units of the currency, and says so', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);
        await fill(fixture, dialog, [['4210 Rent', '1000', ''], ['1200 Bank', '', '1190'], ['1400 Receivables', '190', '']]);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceEnd'), '04/30/2026');
        FormTestingUtilities.click(dialog, 'Post entry');
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The last day needs a first day on or before it.');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceStart'), '04/01/2026');

        await post(fixture, dialog, 'Post entry');
        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` }));
        const today: string = BookkeepingDayUtilities.resolveToday().toISOString();
        expect(toJson(request.request.body)).toEqual({
            documentDate: today,
            postingDate: today,
            performanceStart: '2026-04-01T00:00:00.000Z',
            performanceEnd: '2026-04-30T00:00:00.000Z',
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an entry without a document number
            documentReference: null,
            text: 'Rent April',
            lines: [
                { accountId: ACCOUNT_IDS.rent, debit: '1000.00' },
                { accountId: ACCOUNT_IDS.bank, credit: '1190.00' },
                { accountId: ACCOUNT_IDS.receivables, debit: '190.00' }
            ]
        });
        request.flush(toJson(INVOICE_REVERSAL));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(findDialog()).toBeUndefined();
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('Entry 5 was posted.');
    });

    test('keeps the form open when the api refuses the entry, whose message goes to the ErrorHandler', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root);
        await fill(fixture, dialog, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1200']]);

        await post(fixture, dialog, 'Post entry');
        const message: string = 'The posting day falls into the closed fiscal year 2025.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` }));
        request.flush(body, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(ErrorResponseUtilities.findMessage(errors.at(-1))).toBe(message);
        expect(findDialog()).toBe(dialog);
        expect(FormTestingUtilities.findInput(dialog, 'text')?.value).toBe('Rent April');
    });

    test('says what the entry means for the VAT once its lines need it, and posts it', async () => {
        const answers: Record<string, FakeAnswer> = getVatAnswers();
        const [fixture, root] = await render(answers);
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root, answers);
        await fill(fixture, dialog, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1200']]);
        expect(getVat(dialog)).toBe('');

        // 100 at 19 % is 19
        await fill(fixture, dialog, [['1200 Bank', '119', ''], ['8400 Revenue 19 %', '', '100'], ['1776 Output tax 19 %', '', '19']]);
        await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(getVat(dialog)).toContain('19 % VAT on €100.00: €19.00.');

        await post(fixture, dialog, 'Post entry');
        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` }));
        expect(toJson(request.request.body)).toMatchObject({
            vatRecords: [{ case: 'TAXED', rate: 19, net: '100.00', tax: '19.00', accountId: ACCOUNT_IDS.outputTax }]
        });
    });

    test('asks what the VAT of something bought is, and posts the answer', async () => {
        const answers: Record<string, FakeAnswer> = getVatAnswers();
        const [fixture, root] = await render(answers);
        const dialog: HTMLDialogElement = await openEntryForm(fixture, root, answers);
        await fill(fixture, dialog, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1200']]);
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            await BookkeepingTestingUtilities.select(fixture, dialog, 'Does this payment hold VAT? (4210 Rent)', 'No VAT applies');
        });

        await post(fixture, dialog, 'Post entry');
        const request: TestRequest = await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` }));
        expect(toJson(request.request.body)).toMatchObject({ vatRecords: [{ case: 'NO_EFFECT' }] });
    });

    test('neither posts nor reverses an entry for a user who may not post', async () => {
        const fixture: ComponentFixture<ReadingHostComponent> = TestBed.createComponent(ReadingHostComponent);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(getEntries(root).length).toBeGreaterThan(0);
        const buttons: string[] = [...root.querySelectorAll('button')].map(button => button.textContent.trim());
        expect(buttons).not.toContain('New entry');
        expect(buttons).not.toContain('Reverse');
    });

    test('loads the entries only once the fiscal years loaded, which the first period is taken from', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        TestBed.tick();
        TestBed.inject(HttpTestingController).expectNone(`${BOOKKEEPING_BASE_URL}/entries`);

        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        expect(requests.filter(request => request.request.url === `${BOOKKEEPING_BASE_URL}/entries`)).toHaveLength(1);
    });

    test('shows every entry while the period is empty, without the download of the journal of a period', async () => {
        const [fixture, root] = await render();

        const [start, end] = root.querySelectorAll<HTMLInputElement>('ui-input-date-range input');
        await BookkeepingTestingUtilities.type(fixture, start, '');
        await BookkeepingTestingUtilities.type(fixture, end, '');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString()).toBe('page=1&limit=20&order=DESC');
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Every entry when empty');
        const download: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Download as PDF');
        expect(download?.disabled).toBe(true);
    });

    test('shows the calendar year of today while no fiscal year holds it, and posts entries without a fiscal year', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers({ items: [], totalAmount: 0, debit: '0', credit: '0' }),
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: [] }
        });

        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const year: number = new Date().getFullYear();
        expect(BookkeepingTestingUtilities.findRequest(requests, 'entries')?.request.params.toString())
            .toBe(`page=1&limit=20&from=${year}-01-01&until=${year}-12-31&order=DESC`);
        expect(BookkeepingTestingUtilities.getText(root)).toContain('No entry matches the filters.');
        // the api decides whether an entry can be posted, like into a fiscal year it adds itself
        expect([...root.querySelectorAll('button')].map(button => button.textContent.trim())).toContain('New entry');
    });

    test('says when the books couldn\'t be loaded', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        // the entries still load, for the calendar year of today
        await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(), [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 503 } });

        expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent.trim()).toBe('The books couldn\'t be loaded.');
    });

    test('lists the receipts of each entry, which download, and adds and removes one of an entry of an open fiscal year', async () => {
        const saved: BookkeepingFile[] = [];
        // a browser saves the file, which jsdom can't
        vi.spyOn(BookkeepingFileUtilities, 'save').mockImplementation(file => saved.push(file));
        const reminder: JournalEntryReceiptModel = { ...ORDER_RECEIPT, id: RECEIPT_ID, name: 'mahnung.pdf' };
        const withReceipts: JournalEntryPageModel = {
            ...ENTRY_PAGE_2026,
            items: ENTRIES.map(details => ({ ...details, receipts: details.entry.id === ENTRY_IDS.invoice ? [reminder] : [] }))
        };
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(withReceipts));
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        const [first] = ENTRIES;
        if (first == undefined) {
            throw new Error('The fixtures have no entries.');
        }
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Receipts mahnung.pdf Add receipt');

        // added from the picker of the first entry, and shown once the page loaded again
        const scan: File = new File(['%PDF-1.4'], 'vorauszahlungsbescheid.pdf', { type: 'application/pdf' });
        await BookkeepingTestingUtilities.chooseFile(fixture, getEntries(root)[0] ?? root, scan);
        const upload: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries/${first.entry.id}/receipts` });
        const body: unknown = upload.request.body;
        expect(body instanceof FormData ? body.get('file') : undefined).toEqual(scan);
        upload.flush(toJson(first));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(withReceipts));
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe(`The receipt was added to entry ${first.entry.sequence}.`);

        root.querySelector<HTMLButtonElement>('button[aria-label="Remove receipt mahnung.pdf"]')?.click();
        const question: HTMLDialogElement = await vi.waitFor(() => {
            TestBed.tick();
            const dialog: HTMLDialogElement | undefined = findDialog();
            if (dialog == undefined) {
                throw new Error('No dialog opened.');
            }
            return dialog;
        });
        FormTestingUtilities.click(question, 'Remove');
        await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/receipts/${RECEIPT_ID}` })
            .flush(toJson(ENTRIES[3])));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(withReceipts));
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('The receipt was removed from entry 4.');

        FormTestingUtilities.click(root, 'mahnung.pdf');
        await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/receipts/${RECEIPT_ID}/file` })
            .flush(new Blob(['%PDF-1.4'])));
        await vi.waitFor(() => expect(saved.map(file => file.name)).toEqual(['mahnung.pdf']));
        vi.restoreAllMocks();
    });

    test('offers the receipt of the expense that posted an entry, which downloads, and nothing for an expense without one', async () => {
        const saved: BookkeepingFile[] = [];
        // a browser saves the file, which jsdom can't
        vi.spyOn(BookkeepingFileUtilities, 'save').mockImplementation(file => saved.push(file));
        const ofExpenses: JournalEntryPageModel = {
            ...ENTRY_PAGE_2026,
            items: ENTRIES.map(details => {
                switch (details.entry.id) {
                    case ENTRY_IDS.rent: {
                        return { ...details, entry: { ...details.entry, sourceType: 'bookkeeping.expense', sourceId: DRAFT_EXPENSE.id } };
                    }
                    case ENTRY_IDS.rentReversal: {
                        return { ...details, entry: { ...details.entry, sourceType: 'bookkeeping.expense', sourceId: RECORDED_EXPENSE.id } };
                    }
                    default: {
                        return details;
                    }
                }
            })
        };
        const fixture: ComponentFixture<ReadingHostComponent> = TestBed.createComponent(ReadingHostComponent);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(ofExpenses),
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${DRAFT_EXPENSE.id}`]: { status: 200, body: toJson(DRAFT_EXPENSE) },
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${RECORDED_EXPENSE.id}`]: { status: 200, body: toJson(RECORDED_EXPENSE) }
        });
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(BookkeepingTestingUtilities.getText(getEntries(root)[1])).toContain('Receipts Expense EO-2026-04');
        expect(BookkeepingTestingUtilities.getText(getEntries(root)[2])).not.toContain('Receipts');
        // an entry posted from another source has no document, unless an app resolves it
        expect(requests.filter(request => request.request.url.includes('/expenses/'))).toHaveLength(2);
        expect(BookkeepingTestingUtilities.getText(getEntries(root)[3])).not.toContain('Receipts');

        FormTestingUtilities.click(root, 'Expense EO-2026-04');
        await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/expense-receipts/${EXPENSE_IDS.receipt}/file` })
            .flush(new Blob(['%PDF-1.4'])));
        await vi.waitFor(() => expect(saved.map(file => file.name)).toEqual(['Expense EO-2026-04']));
        vi.restoreAllMocks();
    });

    test('offers the documents an app resolves for the sources of its own, like invoices', async () => {
        const saved: BookkeepingFile[] = [];
        vi.spyOn(BookkeepingFileUtilities, 'save').mockImplementation(file => saved.push(file));
        @Service()
        class InvoiceDocumentService extends BookkeepingSourceDocumentService {
            override async resolveDocuments(entries: JournalEntryModel[]): Promise<Map<string, BookkeepingSourceDocument>> {
                const documents: Map<string, BookkeepingSourceDocument> = await super.resolveDocuments(entries);
                for (const entry of entries) {
                    if (entry.sourceType === 'invoicing.invoice' && entry.sourceId != undefined) {
                        documents.set(entry.id, { name: `Invoice ${entry.documentReference}`, url: `https://invoicing.test/invoices/${entry.sourceId}/pdf` });
                    }
                }
                return documents;
            }
        }
        TestBed.overrideProvider(BookkeepingSourceDocumentService, { useFactory: () => new InvoiceDocumentService() });
        const fixture: ComponentFixture<ReadingHostComponent> = TestBed.createComponent(ReadingHostComponent);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(BookkeepingTestingUtilities.getText(getEntries(root)[3])).toContain('Receipts Invoice RE-2026-0001');
        FormTestingUtilities.click(root, 'Invoice RE-2026-0001');
        await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'GET', url: 'https://invoicing.test/invoices/invoice-1/pdf' })
            .flush(new Blob(['%PDF-1.4']), { headers: { 'content-disposition': 'attachment; filename="RE-2026-0001.pdf"' } }));
        await vi.waitFor(() => expect(saved.map(file => file.name)).toEqual(['RE-2026-0001.pdf']));
        vi.restoreAllMocks();
    });

    test('lists the receipts of an entry for a user who may not post, without adding or removing one', async () => {
        const fixture: ComponentFixture<ReadingHostComponent> = TestBed.createComponent(ReadingHostComponent);
        const reminder: JournalEntryReceiptModel = { ...ORDER_RECEIPT, id: RECEIPT_ID, name: 'mahnung.pdf' };
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({
            ...ENTRY_PAGE_2026,
            items: ENTRIES.map(details => ({ ...details, receipts: details.entry.id === ENTRY_IDS.invoice ? [reminder] : [] }))
        }));
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Receipts mahnung.pdf');
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('Add receipt');
        expect(root.querySelector('button[aria-label="Remove receipt mahnung.pdf"]')).toBeNull();
    });

    describe('asks for the proof that goods sold abroad arrived', () => {
        test('with a button of its own while there is none, on that entry alone', async () => {
            const [fixture, root] = await render(getAnswers(createGoodsAbroadPage([ORDER_RECEIPT])));
            const buttons: HTMLButtonElement[] = [...root.querySelectorAll<HTMLButtonElement>('button')]
                .filter(button => button.textContent.trim() === 'Add proof of delivery');
            expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual(['Add proof of delivery to entry 4']);

            const scan: File = new File(['%PDF-1.4'], 'gelangensbestaetigung.pdf', { type: 'application/pdf' });
            // the second picker of the entry, after that of any receipt
            await BookkeepingTestingUtilities.chooseFile(fixture, getEntries(root)[3] ?? root, scan, 1);
            const upload: TestRequest = TestBed.inject(HttpTestingController)
                .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/receipts` });
            const body: unknown = upload.request.body;
            expect(body instanceof FormData ? [body.get('file'), body.get('isDeliveryProof')] : undefined).toEqual([scan, 'true']);
            upload.flush(toJson(ENTRIES[3]));
            await BookkeepingTestingUtilities.settle(fixture, getAnswers(createGoodsAbroadPage([DELIVERY_PROOF])));
            expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('The proof of delivery was added to entry 4.');
            expect(BookkeepingTestingUtilities.getText(root)).toContain('Receipts gelangensbestaetigung.pdf Proof of delivery Not the proof Add receipt');
            expect(BookkeepingTestingUtilities.getText(root)).not.toContain('Add proof of delivery');
        });

        test.each([
            { receipt: ORDER_RECEIPT, button: 'Use as proof of delivery: bestellung.pdf', done: 'bestellung.pdf is the proof of delivery.' },
            { receipt: DELIVERY_PROOF, button: 'Not the proof: gelangensbestaetigung.pdf', done: 'gelangensbestaetigung.pdf is no longer the proof of delivery.' }
        ])('and says of a receipt whether it is: $button', async ({ receipt, button, done }) => {
            const answers: Record<string, FakeAnswer> = getAnswers(createGoodsAbroadPage([receipt]));
            const [fixture, root] = await render(answers);
            root.querySelector<HTMLButtonElement>(`button[aria-label="${button}"]`)?.click();
            const change: TestRequest = TestBed.inject(HttpTestingController)
                .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/receipts/${receipt.id}` });
            expect(change.request.body).toEqual({ isDeliveryProof: !receipt.isDeliveryProof });
            change.flush(toJson(ENTRIES[3]));
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe(done);
        });

        test.each([
            { of: 'a credit note', page: createGoodsAbroadPage([ORDER_RECEIPT], { net: '-1000' }) },
            { of: 'a service', page: createGoodsAbroadPage([ORDER_RECEIPT], { kind: 'SERVICE_TO_EU' }) },
            { of: 'a reversed entry', page: createGoodsAbroadPage([ORDER_RECEIPT], {}, ENTRY_IDS.invoiceReversal) }
        ])('but not for $of', async ({ page }) => {
            const [, root] = await render(getAnswers(page));
            expect(BookkeepingTestingUtilities.getText(root)).toContain('Receipts bestellung.pdf Add receipt');
            expect(BookkeepingTestingUtilities.getText(root)).not.toContain('roof of delivery');
        });

        test('and shows who may not post which receipt is the proof', async () => {
            const fixture: ComponentFixture<ReadingHostComponent> = TestBed.createComponent(ReadingHostComponent);
            const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(createGoodsAbroadPage([DELIVERY_PROOF])));
            const text: string = BookkeepingTestingUtilities.getText(fixture.nativeElement as HTMLElement);
            expect(text).toContain('Receipts gelangensbestaetigung.pdf Proof of delivery');
            expect(text).not.toContain('Not the proof');
            expect(requests.some(({ request }) => request.url.endsWith('/vat-uncharged-kinds'))).toBe(false);
        });
    });

    test('adds a receipt to an entry of a closed fiscal year, and removes only one added since', async () => {
        const late: JournalEntryReceiptModel = { ...DELIVERY_PROOF, uploadedAt: '2027-02-20T09:00:00.000Z' };
        const [, root] = await render({
            ...getAnswers(createGoodsAbroadPage([ORDER_RECEIPT, late])),
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: {
                status: 200,
                body: toJson(FISCAL_YEARS.map(fiscalYear => ({ ...fiscalYear, closedAt: new Date('2027-02-15T10:00:00.000Z') })))
            }
        });
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Add receipt');
        const removing: (string | null)[] = [...root.querySelectorAll('button[aria-label^="Remove receipt"]')].map(button => button.getAttribute('aria-label'));
        expect(removing).toEqual(['Remove receipt gelangensbestaetigung.pdf']);
    });
});