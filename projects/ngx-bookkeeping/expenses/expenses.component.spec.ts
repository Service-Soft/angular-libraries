import { HttpErrorResponse, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BookkeepingConfig, BookkeepingService, BookkeepingSupplierOption, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, Mock, test, vi } from 'vitest';
import { ErrorResponseBody, ExpenseModel, ExpenseReceiptProposalModel, ExpenseSupplierModel, PaginationResult } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, ACCOUNTS, BOOKKEEPING_BASE_URL, CORRECTION_EXPENSE, DRAFT_EXPENSE, E_INVOICE_PROPOSAL, EXPENSE_IDS, EXPENSE_PAGE, HOSTING_EXPENSE, HOSTING_SUPPLIER, HOSTING_SUPPLIER_ID, LAPTOP_EXPENSE, LAPTOP_PROPOSAL, OFFICE_EQUIPMENT, RECORDED_EXPENSE, SUPPLIER, SUPPLIER_EXPENSE_PAGE, SUPPLIER_ID, toJson, VAT_COUNTRY_QUESTION, VAT_DOMESTIC_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION, VAT_NO_QUESTION, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { ExpenseService } from './expense.service';
import { ExpensesComponent } from './expenses.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-expenses [canManage]="canManage()" [canManageFixedAssets]="canManageFixedAssets()" [supplierId]="supplierId()" [supplier]="supplier()" />',
    imports: [ExpensesComponent]
})
class HostComponent {
    readonly canManage: InputSignal<boolean> = input(true);
    readonly canManageFixedAssets: InputSignal<boolean> = input(false);
    readonly supplierId: InputSignal<string | undefined> = input<string | undefined>(undefined);
    readonly supplier: InputSignal<ExpenseSupplierModel | undefined> = input<ExpenseSupplierModel | undefined>(undefined);
}

const EXPENSES_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/expenses`;

const QUESTION_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/vat-purchase-question`;

const RATE_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/exchange-rate`;

const PROPOSAL_PATH: string = `POST ${BOOKKEEPING_BASE_URL}/expense-receipts/proposal`;

/**
 * The errors the ErrorHandler of the app got.
 */
let errors: unknown[];

function getAnswers(page: PaginationResult<ExpenseModel> = EXPENSE_PAGE): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        // the account of the office equipment, which an expense is recorded as a fixed asset from
        [`GET ${BOOKKEEPING_BASE_URL}/accounts`]: { status: 200, body: toJson([OFFICE_EQUIPMENT, ...ACCOUNTS]) },
        [EXPENSES_PATH]: { status: 200, body: toJson(page) },
        [RATE_PATH]: { status: 200, body: { rate: '1.1698', ratedOn: '2026-04-01T00:00:00.000Z' } },
        // a currency no rate is published of
        // eslint-disable-next-line unicorn/no-null -- the api answers null without a rate
        [`${RATE_PATH}?currency=MVR`]: { status: 200, body: { rate: null, ratedOn: null } },
        ...getQuestions()
    };
}

// what the api asks about the items: about one without VAT of a supplier from abroad, and nothing about one with VAT, as of a
// supplier of the country of the books.
function getQuestions(): Record<string, FakeAnswer> {
    return {
        [QUESTION_PATH]: { status: 200, body: toJson(VAT_EU_QUESTION) },
        [`${QUESTION_PATH}?rate=19`]: { status: 200, body: toJson(VAT_NO_QUESTION) },
        [`${QUESTION_PATH}?rate=7`]: { status: 200, body: toJson(VAT_NO_QUESTION) }
    };
}

async function render(
    canManage: boolean = true,
    page: PaginationResult<ExpenseModel> = EXPENSE_PAGE
): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('canManage', canManage);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

// the values of the rows, without the labels a phone shows before each.
function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => {
        const copy: Element = row.cloneNode(true) as Element;
        for (const label of copy.querySelectorAll('[aria-hidden="true"]')) {
            label.remove();
        }
        return BookkeepingTestingUtilities.getText(copy);
    });
}

// the dialog service renders the dialogs into the body.
function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

/**
 * How long a dialog may take to open: the first one loads the chunks of the dialog and of the fields of its form.
 */
const DIALOG_TIMEOUT: number = 5000;

// waits for a dialog to open, above the one given, and its form to load, which loads its fields and their options. The
// form of an expense has loaded once it shows its items, another one once it shows the text given.
async function waitForDialog(
    fixture: ComponentFixture<HostComponent>,
    page: PaginationResult<ExpenseModel> = EXPENSE_PAGE,
    above?: HTMLDialogElement,
    loadedText: string = 'VAT rate in %'
): Promise<HTMLDialogElement> {
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = findDialog();
        if (opened == undefined || opened === above) {
            throw new Error('No dialog opened.');
        }
        return opened;
    }, DIALOG_TIMEOUT);
    // answers what the form loads as it asks, without waiting for the fixture to be stable, which the chunks it loads
    // keep it from being in between
    await vi.waitFor(async () => {
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        HttpTestingUtilities.flushAll(TestBed.inject(HttpTestingController), getAnswers(page));
        TestBed.tick();
        if (dialog.querySelector('form') != undefined && !dialog.textContent.includes(loadedText)) {
            throw new Error('The form isn\'t loaded yet.');
        }
    }, { timeout: DIALOG_TIMEOUT, interval: 50 });
    await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
    return dialog;
}

// opens the expense of a row, by the button of its first value.
async function openRow(fixture: ComponentFixture<HostComponent>, documentNumber: string): Promise<HTMLDialogElement> {
    const row: Element | undefined = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ui-table tbody tr')]
        .find(candidate => candidate.textContent.includes(documentNumber));
    row?.querySelector<HTMLButtonElement>('td button')?.click();
    return await waitForDialog(fixture);
}

// the items of the menu of the actions at the heading of the dialog of an expense.
function getMenuItems(dialog: HTMLDialogElement): HTMLButtonElement[] {
    return [...dialog.querySelectorAll<HTMLButtonElement>('ui-menu-item button')];
}

function findMenuItem(dialog: HTMLDialogElement, label: string): HTMLButtonElement | undefined {
    return getMenuItems(dialog).find(button => button.textContent.trim() === label);
}

// the items of the menu above the table of what can be done with the selected expenses.
function findBulkItem(root: HTMLElement, label: string): HTMLButtonElement | undefined {
    return [...root.querySelectorAll<HTMLButtonElement>('ngx-entity-bulk-actions ui-menu-item button')]
        .find(button => button.textContent.trim() === label);
}

// checks the checkboxes of the rows of the expenses with these document numbers.
async function selectRows(fixture: ComponentFixture<HostComponent>, documentNumbers: string[]): Promise<void> {
    for (const row of (fixture.nativeElement as HTMLElement).querySelectorAll('ui-table tbody tr')) {
        if (documentNumbers.some(documentNumber => row.textContent.includes(documentNumber))) {
            row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        }
    }
    await BookkeepingTestingUtilities.render(fixture);
}

// leaves the dialog of an expense by a button of its own, like Cancel.
async function leave(dialog: HTMLDialogElement, label: string): Promise<void> {
    FormTestingUtilities.click(dialog, label);
    await vi.waitFor(() => {
        TestBed.tick();
        expect(findDialog()).toBeUndefined();
    });
}

async function save(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement, label: string = 'Save'): Promise<void> {
    dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    expect(dialog.querySelector('button[type="submit"]')?.textContent.trim()).toBe(label);
    await BookkeepingTestingUtilities.render(fixture);
}

const DIFFERS_LABEL: string = 'The document states another name, address, VAT ID or country';

const ACCOUNTS_DIFFER_LABEL: string = 'Post the items on different accounts';

const SUPPLIER_OPTIONS: BookkeepingSupplierOption[] = [{ id: SUPPLIER_ID, label: SUPPLIER.name, supplier: SUPPLIER }];

// the seller of E_INVOICE_PROPOSAL, as the app keeps it: under another name, without an address and with its VAT ID in groups
const PAPER_OPTION: BookkeepingSupplierOption = {
    id: 'paper',
    label: 'Example Paper, Berlin',
    // eslint-disable-next-line unicorn/no-null -- the api takes null for a supplier without an address
    supplier: { name: 'Example Paper', address: null, vatId: 'DE 111 222 333' }
};

// chooses the e-invoice of the paper supplier as the receipt.
async function chooseEInvoice(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement): Promise<void> {
    await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['<Invoice/>'], 'ep-2026-051.xml', { type: '' }));
    await BookkeepingTestingUtilities.settle(fixture, { ...getQuestions(), [PROPOSAL_PATH]: { status: 200, body: toJson(E_INVOICE_PROPOSAL) } });
}

// an app with suppliers of its own.
function provideSuppliers(options: BookkeepingSupplierOption[] = SUPPLIER_OPTIONS, addSupplier?: BookkeepingConfig['addSupplier']): void {
    TestBed.configureTestingModule({
        providers: [
            provideBookkeepingConfig({
                baseUrl: BOOKKEEPING_BASE_URL,
                resolveSuppliers: async () => await Promise.resolve([...options]),
                ...addSupplier == undefined ? {} : { addSupplier }
            })
        ]
    });
}

function getSupplierText(dialog: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(dialog.querySelector('ngx-expense-supplier-field'));
}

function findSupplierInput(dialog: HTMLElement): HTMLInputElement | undefined {
    return dialog.querySelector<HTMLInputElement>('ngx-expense-supplier-field input[role="combobox"]') ?? undefined;
}

function findCheckbox(dialog: HTMLElement, label: string): HTMLInputElement | undefined {
    return [...dialog.querySelectorAll('ui-input-boolean')]
        .find(field => field.textContent.includes(label))
        ?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? undefined;
}

async function toggle(fixture: ComponentFixture<HostComponent>, dialog: HTMLElement, label: string): Promise<void> {
    findCheckbox(dialog, label)?.click();
    await BookkeepingTestingUtilities.render(fixture);
}

// the inputs of the amounts with the label, one of each item, and of each VAT rate the document states another VAT of.
function findAmounts(dialog: HTMLElement, label: string): HTMLInputElement[] {
    return [...dialog.querySelectorAll('ui-input-number')]
        .filter(field => BookkeepingTestingUtilities.getText(field.querySelector('label')).replace(' *', '') === label)
        .flatMap(field => field.querySelector('input') ?? []);
}

// what a new expense needs apart from its supplier.
async function fillIn(fixture: ComponentFixture<HostComponent>, dialog: HTMLElement): Promise<void> {
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'SS-120');
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceStart'), '04/01/2026');
    await BookkeepingTestingUtilities.select(fixture, dialog, 'Account', '4210 Rent');
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'VAT rate in %'), '19');
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Net'), '10');
}

// the selects of the reasons of the items without VAT, whose first option is the empty one.
function findReasons(dialog: HTMLElement): HTMLSelectElement[] {
    return [...dialog.querySelectorAll<HTMLSelectElement>('ngx-entity-form-array select[name="vatReason"]')];
}

function getReasons(dialog: HTMLElement): (string | undefined)[] {
    return findReasons(dialog).map(({ selectedOptions }) => selectedOptions[0]?.textContent.trim());
}

async function chooseReason(fixture: ComponentFixture<HostComponent>, dialog: HTMLElement, index: number, reason: string): Promise<void> {
    const item: HTMLElement | null = dialog.querySelector(`[data-entity-form-key="items.${index}"]`);
    if (item == undefined) {
        throw new Error(`There is no item ${index}.`);
    }
    await BookkeepingTestingUtilities.select(fixture, item, 'VAT treatment', reason);
}

// opens the form of a new expense of the hosting company from Ireland, filled in but for its reason, with the items given.
async function openHosting(
    page: PaginationResult<ExpenseModel>,
    nets: string[]
): Promise<[ComponentFixture<HostComponent>, HTMLDialogElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('supplierId', HOSTING_SUPPLIER_ID);
    fixture.componentRef.setInput('supplier', HOSTING_SUPPLIER);
    await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
    FormTestingUtilities.click(fixture.nativeElement as HTMLElement, 'New expense');
    const dialog: HTMLDialogElement = await waitForDialog(fixture, page);
    await fillIn(fixture, dialog);
    expect(findReasons(dialog)).toEqual([]);
    for (const [index, net] of nets.entries()) {
        if (index > 0) {
            FormTestingUtilities.click(dialog, 'Add an item');
            await BookkeepingTestingUtilities.render(fixture);
        }
        await BookkeepingTestingUtilities.type(fixture, findAmounts(dialog, 'VAT rate in %')[index], '0');
        await BookkeepingTestingUtilities.type(fixture, findAmounts(dialog, 'Net')[index], net);
    }
    await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
        // a service and work each at 2 rates, goods at 3, land at one, import VAT, something without VAT, and the empty one
        expect(findReasons(dialog).map(({ options }) => options.length)).toEqual(nets.map(() => 11));
    }, DIALOG_TIMEOUT);
    return [fixture, dialog];
}

// opens the form of a new expense of the stationery supplier, filled in, in another currency.
async function openInCurrency(currency: string): Promise<[ComponentFixture<HostComponent>, HTMLDialogElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('supplierId', SUPPLIER_ID);
    fixture.componentRef.setInput('supplier', SUPPLIER);
    await BookkeepingTestingUtilities.settle(fixture, getAnswers());
    FormTestingUtilities.click(fixture.nativeElement as HTMLElement, 'New expense');
    const dialog: HTMLDialogElement = await waitForDialog(fixture);
    await fillIn(fixture, dialog);
    return [fixture, dialog, await chooseCurrency(fixture, dialog, currency)];
}

// chooses the currency, and returns the rates it asked for once they show, whose field the form loads first.
async function chooseCurrency(fixture: ComponentFixture<HostComponent>, dialog: HTMLElement, currency: string): Promise<TestRequest[]> {
    await BookkeepingTestingUtilities.select(fixture, dialog, 'Currency', currency);
    const requests: TestRequest[] = [];
    await vi.waitFor(async () => {
        requests.push(...await BookkeepingTestingUtilities.settle(fixture, getAnswers()));
        expect(getExchangeText(dialog) === '').toBe(currency === 'EUR Euro');
    }, DIALOG_TIMEOUT);
    return requests.filter(({ request }) => request.url.endsWith('/exchange-rate'));
}

function getExchangeText(dialog: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(dialog.querySelector('ngx-expense-exchange-field'));
}

const COUNTRY_LABEL: string = 'Country the supplier is based in';

const EMPTY_PAGE: PaginationResult<ExpenseModel> = { items: [], totalAmount: 0 };

// answers the write of an expense, and returns what it sent.
async function getSaved(fixture: ComponentFixture<HostComponent>, method: 'POST' | 'PUT'): Promise<unknown> {
    const path: string = method === 'POST' ? 'expenses' : `expenses/${EXPENSE_IDS.draft}`;
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
        ...getAnswers(),
        [`${method} ${BOOKKEEPING_BASE_URL}/${path}`]: { status: 200, body: toJson(DRAFT_EXPENSE) }
    });
    return requests.find(({ request }) => request.method === method)?.request.body;
}

// the first dialog of a test loads the chunks of the dialog and of the fields of its form
describe('ExpensesComponent', { timeout: 15_000 }, () => {
    let removeModalDialogs: () => void;
    let removePopovers: () => void;

    beforeEach(() => {
        errors = [];
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        removePopovers = PopoverTestingUtilities.addPopovers();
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
        removePopovers();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    test('shows the first page of the expenses with their totals and states, and what each of them allows in its dialog', async () => {
        const [fixture, root, requests] = await render();

        expect(requests.filter(request => request.request.url === `${BOOKKEEPING_BASE_URL}/expenses`).map(request => request.request.params.toString()))
            .toEqual(['page=1&limit=20']);
        // the actions are in the dialogs the rows open; only a draft has the icon that deletes it in its row
        expect(getRows(root)).toEqual([
            '04/01/2026 Example Offices Ltd. EO-2026-04 Draft 04/15/2026 €1,190.00',
            '03/20/2026 Sample Stationery Inc. SS-118 Recorded €140.40',
            '03/02/2026 Sample Stationery Inc. SS-117 Correction €59.50'
        ]);
        expect(root.querySelectorAll('tbody button[aria-label^="Delete"]')).toHaveLength(1);
        expect([...root.querySelectorAll('ui-table-actions > button, ngx-entity-bulk-actions > button')].map(button => button.textContent.trim()))
            .toEqual(['With selected', 'New expense']);

        const draft: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        expect(getMenuItems(draft).map(item => item.textContent.trim())).toEqual(['Receipt', 'Record']);
        expect(findMenuItem(draft, 'Record')?.disabled).toBe(false);
        expect([...draft.querySelectorAll('button')].map(button => button.textContent.trim())).toContain('Delete');
        await leave(draft, 'Cancel');

        const recorded: HTMLDialogElement = await openRow(fixture, 'SS-118');
        expect(getMenuItems(recorded).map(item => item.textContent.trim())).toEqual(['Receipt', 'Correct']);
        // a recorded expense has no receipt
        expect(findMenuItem(recorded, 'Receipt')?.disabled).toBe(true);
    });

    test('says which expense corrects a recorded one, and offers no second correction of it', async () => {
        const corrected: ExpenseModel = { ...RECORDED_EXPENSE, correctedByExpenseId: EXPENSE_IDS.correction };
        const [fixture, root] = await render(true, { items: [corrected, CORRECTION_EXPENSE], totalAmount: 2 });

        expect(getRows(root)[0]).toBe('03/20/2026 Sample Stationery Inc. SS-118 Corrected by SS-117 €140.40');
        expect(findMenuItem(await openRow(fixture, 'SS-118'), 'Correct')?.disabled).toBe(true);
    });

    test('names no correction that isn\'t on the page', async () => {
        const corrected: ExpenseModel = { ...RECORDED_EXPENSE, correctedByExpenseId: EXPENSE_IDS.correction };
        const [, root] = await render(true, { items: [corrected], totalAmount: 1 });

        expect(getRows(root)).toEqual(['03/20/2026 Sample Stationery Inc. SS-118 Corrected €140.40']);
    });

    test('only downloads receipts and opens the expenses to read them without the permission to manage expenses', async () => {
        const [fixture, root] = await render(false);

        expect(getRows(root)).toEqual([
            '04/01/2026 Example Offices Ltd. EO-2026-04 Draft 04/15/2026 €1,190.00',
            '03/20/2026 Sample Stationery Inc. SS-118 Recorded €140.40',
            '03/02/2026 Sample Stationery Inc. SS-117 Correction €59.50'
        ]);
        expect(root.querySelector('ui-table-actions button')).toBeNull();

        const dialog: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Expense EO-2026-04');
        expect(getMenuItems(dialog).map(item => item.textContent.trim())).toEqual(['Receipt']);
        expect([...dialog.querySelectorAll<HTMLInputElement>('input:not([type="hidden"])')].filter(field => !field.readOnly && !field.disabled && field.ariaReadOnly !== 'true').map(field => field.name)).toEqual([]);
        expect(dialog.querySelector('button[type="submit"]')).toBeNull();
        // the receipt by the name and size of its file
        expect(dialog.textContent).toContain('invoice-eo-2026-04.pdf');
        expect(dialog.textContent).toContain('48.2 kB');
    });

    test('lists the expenses with the config of its route, over the one of the app', async () => {
        const sectionUrl: string = '/api/section/books';
        // the answers of the fixtures, at the url of the route
        const answers: Record<string, FakeAnswer> = Object.fromEntries(Object.entries(getAnswers())
            .map(([key, answer]) => [key.replace(BOOKKEEPING_BASE_URL, sectionUrl), answer]));
        TestBed.configureTestingModule({
            providers: [provideRouter([{ path: 'section', providers: [provideBookkeepingConfig({ baseUrl: sectionUrl })], component: ExpensesComponent }])]
        });
        const harness: RouterTestingHarness = await RouterTestingHarness.create();
        await harness.navigateByUrl('/section');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(harness.fixture, answers);

        expect(requests.filter(request => request.request.url === `${sectionUrl}/expenses`)).toHaveLength(1);
        expect(requests.filter(request => request.request.url.startsWith(BOOKKEEPING_BASE_URL))).toEqual([]);
        expect(getRows(harness.fixture.nativeElement as HTMLElement)).toHaveLength(EXPENSE_PAGE.items.length);
    });

    test('filters the expenses by their document number and the name of their supplier together, and by the supplier of the app', async () => {
        // provided by the view that lists them, not in the root
        TestBed.configureTestingModule({ providers: [ExpenseService] });
        TestBed.inject(BookkeepingService);
        const loaded: Promise<PaginationResult<unknown>> = TestBed.inject(ExpenseService).resolvePage({
            page: 2,
            limit: 20,
            filter: { documentNumber: 'SS', supplier: { name: 'Sample' }, supplierId: SUPPLIER_ID }
        });
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne(candidate => candidate.url === `${BOOKKEEPING_BASE_URL}/expenses`);
        expect(request.request.params.toString()).toBe(`page=2&limit=20&documentNumber=SS&supplierName=Sample&supplierId=${SUPPLIER_ID}`);
        request.flush(toJson(SUPPLIER_EXPENSE_PAGE));
        // the form of an expense asks for the day it was received by the VAT method of the books
        TestBed.inject(HttpTestingController).expectOne(`${BOOKKEEPING_BASE_URL}/settings`).flush(toJson(VAT_SETTINGS));

        expect((await loaded).totalAmount).toBe(SUPPLIER_EXPENSE_PAGE.totalAmount);
    });

    test('shows only the expenses of the supplier of the app it is given', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        fixture.componentRef.setInput('supplierId', SUPPLIER_ID);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(SUPPLIER_EXPENSE_PAGE));

        expect(BookkeepingTestingUtilities.findRequest(requests, 'expenses')?.request.params.toString())
            .toBe(`page=1&limit=20&supplierId=${SUPPLIER_ID}`);
    });

    test('downloads the receipt of an expense under the name the api gives it', async () => {
        // jsdom has no object urls, which saving a file in the browser takes, and doesn't follow links.
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:receipt'), revokeObjectURL: vi.fn() }));
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        const [fixture] = await render();

        findMenuItem(await openRow(fixture, 'EO-2026-04'), 'Receipt')?.click();
        // the action runs once the editor loaded it
        const request: TestRequest = await vi.waitFor(() => {
            TestBed.tick();
            return TestBed.inject(HttpTestingController).expectOne(`${BOOKKEEPING_BASE_URL}/expense-receipts/${EXPENSE_IDS.receipt}/file`);
        });
        request.flush(new Blob(['%PDF-1.4']), { headers: new HttpHeaders({ 'content-disposition': 'attachment; filename="rent-april.pdf"' }) });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(saved).toEqual(['rent-april.pdf']);
    });

    test('records a draft once the user confirms, and loads the page again', async () => {
        const [fixture, root] = await render();

        const expense: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        findMenuItem(expense, 'Record')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, EXPENSE_PAGE, expense);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Record this expense?');
        FormTestingUtilities.click(dialog, 'Record');
        await BookkeepingTestingUtilities.render(fixture);
        const recorded: ExpenseModel = { ...DRAFT_EXPENSE, recordedAt: new Date('2026-04-02T10:00:00.000Z') };
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}/recording` })
            .flush(toJson(recorded));
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers({ ...EXPENSE_PAGE, items: [recorded] }),
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}`]: { status: 200, body: toJson(recorded) }
        };
        // the dialog shows it as recorded, which the user only reads
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(getMenuItems(expense).map(item => item.textContent.trim())).toEqual(['Receipt', 'Correct']);
        });
        // which loads the journal and the closing on the same page again
        expect(TestBed.inject(BookkeepingService).lastPosting()).toEqual(recorded);

        await leave(expense, 'Close');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(BookkeepingTestingUtilities.findRequest(requests, 'expenses')).toBeDefined();
        expect(getRows(root)).toEqual(['04/01/2026 Example Offices Ltd. EO-2026-04 Recorded 04/15/2026 €1,190.00']);
    });

    test('records the selected drafts from the menu above the table after one question, and loads the page again', async () => {
        const [fixture, root] = await render();
        const recordedNumber: string = RECORDED_EXPENSE.documentNumber;

        // only a draft is recorded or deleted
        await selectRows(fixture, [recordedNumber]);
        expect(findBulkItem(root, 'Record')?.disabled).toBe(true);
        expect(findBulkItem(root, 'Delete')?.disabled).toBe(true);
        await selectRows(fixture, ['EO-2026-04']);
        expect(findBulkItem(root, 'Delete')?.className).toContain('text-error');

        findBulkItem(root, 'Record')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Record the selected drafts?');
        FormTestingUtilities.click(dialog, 'Record');
        await BookkeepingTestingUtilities.render(fixture);
        const recorded: ExpenseModel = { ...DRAFT_EXPENSE, recordedAt: new Date('2026-04-02T10:00:00.000Z') };
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}/recording` })
            .flush(toJson(recorded));
        const answers: Record<string, FakeAnswer> = getAnswers({ ...EXPENSE_PAGE, items: [recorded] });
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(findDialog()).toBeUndefined();
        });
        expect(getRows(root)).toEqual(['04/01/2026 Example Offices Ltd. EO-2026-04 Recorded 04/15/2026 €1,190.00']);
    });

    test('hands a refusal to record a draft to the error handler', async () => {
        const [fixture] = await render();

        const expense: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        findMenuItem(expense, 'Record')?.click();
        FormTestingUtilities.click(await waitForDialog(fixture, EXPENSE_PAGE, expense), 'Record');
        await BookkeepingTestingUtilities.render(fixture);
        const message: string = 'The day 2026-04-01 falls into no open fiscal year.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne(({ method }) => method === 'POST')
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(errors).toHaveLength(1);
        expect(errors[0]).toBeInstanceOf(HttpErrorResponse);
    });

    test('keeps a draft from being recorded while no open fiscal year holds its document date, and says why', async () => {
        const inClosedYear: ExpenseModel = { ...DRAFT_EXPENSE, documentDate: new Date('2025-12-10T00:00:00.000Z') };
        const [fixture, root] = await render(true, { items: [inClosedYear], totalAmount: 1 });

        expect(getRows(root)[0]).toContain('Draft No open fiscal year holds its document date');
        expect(findMenuItem(await openRow(fixture, 'EO-2026-04'), 'Record')?.disabled).toBe(true);
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('The books have no fiscal year yet.');
    });

    test('says that expenses stay drafts while the books have no fiscal year', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: [] }
        });
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-callout p'))).toBe(
            'The books have no fiscal year yet. Expenses are saved as drafts, and recorded once a fiscal year holds their document date.'
        );
        expect(findMenuItem(await openRow(fixture, 'EO-2026-04'), 'Record')?.disabled).toBe(true);
    });

    test('deletes a draft from its dialog once the user confirms', async () => {
        const [fixture, root] = await render();

        const expense: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        FormTestingUtilities.click(expense, 'Delete');
        const dialog: HTMLDialogElement = await waitForDialog(fixture, EXPENSE_PAGE, expense);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Delete this draft?');
        FormTestingUtilities.click(dialog, 'Delete');
        await BookkeepingTestingUtilities.render(fixture);
        HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController)
            .expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` }));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: EXPENSE_PAGE.items.slice(1), totalAmount: 2 }));

        expect(getRows(root)).toHaveLength(2);
    });

    test('changes a draft in the dialog of its form with everything it states', async () => {
        const [fixture] = await render();

        const dialog: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Edit EO-2026-04');
        expect(FormTestingUtilities.findInput(dialog, 'name')?.value).toBe('Example Offices Ltd.');
        expect(FormTestingUtilities.findLabelledInput(dialog, 'VAT')?.value).toBe('190');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'EO-2026-04a');
        await save(fixture, dialog);
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` });
        expect(request.request.body).toEqual({
            // with the country its VAT ID names
            supplier: { ...DRAFT_EXPENSE.supplier, countryId: 'DE' },
            documentNumber: 'EO-2026-04a',
            documentDate: DRAFT_EXPENSE.documentDate,
            dueDate: DRAFT_EXPENSE.dueDate,
            performanceStart: DRAFT_EXPENSE.performanceStart,
            performanceEnd: DRAFT_EXPENSE.performanceEnd,
            // in the decimals of the currency
            totals: [{ rate: 19, net: '1000.00', tax: '190.00' }],
            // the draft states none, so the form shows its amounts as one
            // eslint-disable-next-line unicorn/no-null -- the api takes null for no description, and for the account of the expense
            items: [{ description: null, rate: 19, net: '1000.00', tax: '190.00', accountId: null }],
            currency: 'EUR',
            accountId: DRAFT_EXPENSE.accountId,
            // the receipt it has
            receiptId: EXPENSE_IDS.receipt
        });
        const saved: ExpenseModel = { ...DRAFT_EXPENSE, documentNumber: 'EO-2026-04a' };
        request.flush(toJson(saved));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...EXPENSE_PAGE, items: [saved] }));

        expect(findDialog()).toBeUndefined();
    });

    test('asks for the day a document of an earlier month was received, for books with a VAT method, and saves it', async () => {
        const received: ExpenseModel = { ...DRAFT_EXPENSE, receiptId: undefined, receiptFile: undefined };
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers({ items: [received], totalAmount: 1 }),
            [`GET ${BOOKKEEPING_BASE_URL}/settings`]: { status: 200, body: toJson(VAT_SETTINGS) }
        };
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, answers);

        const dialog: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        // the draft is of April 2026, which today isn't
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Received on')?.required).toBe(true);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'receivedOn'), '05/04/2026');
        await save(fixture, dialog);
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` });
        expect(request.request.body).toMatchObject({ receivedOn: new Date('2026-05-04T00:00:00.000Z') });
        request.flush(toJson(received));
    });

    test('enters a new expense for the supplier of the app with the receipt the user chose, which it uploads first', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        fixture.componentRef.setInput('supplierId', SUPPLIER_ID);
        fixture.componentRef.setInput('supplier', SUPPLIER);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(SUPPLIER_EXPENSE_PAGE));

        FormTestingUtilities.click(fixture.nativeElement as HTMLElement, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture, SUPPLIER_EXPENSE_PAGE);
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('New expense');
        // the supplier is known, so the form only names it, and asks for its values where the document states others
        expect(getSupplierText(dialog)).toBe('Supplier Sample Stationery Inc. 2 Sample Road, 54321 Sample City Germany DE987654321');
        expect(FormTestingUtilities.findInput(dialog, 'name')).toBeNull();
        await toggle(fixture, dialog, DIFFERS_LABEL);
        expect(FormTestingUtilities.findInput(dialog, 'name')?.value).toBe(SUPPLIER.name);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'vatId'), 'DE1');
        await toggle(fixture, dialog, DIFFERS_LABEL);
        expect(getSupplierText(dialog)).toContain('DE987654321');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'SS-119');
        await BookkeepingTestingUtilities.select(fixture, dialog, 'Account', '4210 Rent');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'VAT rate in %'), '19');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Net'), '10.5');
        // the VAT is net times the rate, rounded to the cent, which can't be typed
        expect(FormTestingUtilities.findLabelledInput(dialog, 'VAT')?.value).toBe('2');
        expect(FormTestingUtilities.findLabelledInput(dialog, 'VAT')?.readOnly).toBe(true);
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Gross')?.value).toBe('12.5');
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe('Net €10.50 VAT 19 % €2.00 Gross €12.50');
        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['%PDF-1.4'], 'stationery.pdf', { type: 'application/pdf' }));
        // an app that doesn't turn on reading e-invoices answers 404, which changes nothing
        await BookkeepingTestingUtilities.settle(fixture, { ...getQuestions(), [PROPOSAL_PATH]: { status: 404 } });
        expect(FormTestingUtilities.findInput(dialog, 'documentNumber')?.value).toBe('SS-119');
        // the day it was done on is asked for, and a last day before it refused
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceStart'), '04/01/2026');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceEnd'), '03/31/2026');
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The last day needs a first day on or before it.');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceEnd'), '04/30/2026');
        await save(fixture, dialog);
        const created: ExpenseModel = { ...DRAFT_EXPENSE, supplier: SUPPLIER, documentNumber: 'SS-119', supplierId: SUPPLIER_ID };
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(SUPPLIER_EXPENSE_PAGE),
            [`POST ${BOOKKEEPING_BASE_URL}/expense-receipts`]: { status: 201, body: { id: 'receipt-2' } },
            [`POST ${BOOKKEEPING_BASE_URL}/expenses`]: { status: 201, body: toJson(created) }
        });

        const writes: TestRequest[] = requests.filter(request => request.request.method === 'POST');
        expect(writes.map(request => request.request.url)).toEqual([`${BOOKKEEPING_BASE_URL}/expense-receipts`, `${BOOKKEEPING_BASE_URL}/expenses`]);
        expect(writes[0]?.request.body).toBeInstanceOf(FormData);
        expect(writes[1]?.request.body).toMatchObject({
            supplierId: SUPPLIER_ID,
            supplier: SUPPLIER,
            documentNumber: 'SS-119',
            performanceStart: new Date('2026-04-01T00:00:00.000Z'),
            performanceEnd: new Date('2026-04-30T00:00:00.000Z'),
            totals: [{ rate: 19, net: '10.50', tax: '2.00' }],
            currency: 'EUR',
            accountId: ACCOUNT_IDS.rent,
            receiptId: 'receipt-2'
        });
        expect(findDialog()).toBeUndefined();
    });

    test('fills in a new expense from the e-invoice the user chose, and saves it for another seller only once confirmed', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        fixture.componentRef.setInput('supplierId', SUPPLIER_ID);
        fixture.componentRef.setInput('supplier', SUPPLIER);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(SUPPLIER_EXPENSE_PAGE));
        FormTestingUtilities.click(fixture.nativeElement as HTMLElement, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture, SUPPLIER_EXPENSE_PAGE);
        await BookkeepingTestingUtilities.select(fixture, dialog, 'Account', '4210 Rent');

        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['<rsm:CrossIndustryInvoice/>'], 'ep-2026-051.xml', { type: 'text/xml' }));
        const read: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...getQuestions(),
            [PROPOSAL_PATH]: { status: 200, body: toJson(E_INVOICE_PROPOSAL) }
        });

        expect(read.filter(({ request }) => request.method === 'POST').map(({ request }) => request.body)).toEqual([expect.any(FormData)]);
        expect(FormTestingUtilities.findInput(dialog, 'documentNumber')?.value).toBe('EP-2026-051');
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe('Net €250.00 VAT 19 % €38.00 VAT 7 % €3.50 Gross €291.50');
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(
            'The fields are filled in from the e-invoice, which doesn\'t add up: The total with VAT less what was paid and plus the rounding is 291.5, but the invoice states 219.5 as due.'
        );
        // the supplier of the page stays, which the user confirms to save the expense for
        expect(getSupplierText(dialog)).toContain(SUPPLIER.name);
        const confirmation: HTMLInputElement | undefined = findCheckbox(dialog, 'Save for this supplier anyway');
        expect(BookkeepingTestingUtilities.getText(confirmation?.closest('ui-input-boolean'))).toContain(
            'Save for this supplier anyway * The e-invoice names Example Paper GmbH as its seller, not this supplier.'
        );
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        confirmation?.click();
        await BookkeepingTestingUtilities.render(fixture);
        await save(fixture, dialog);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(SUPPLIER_EXPENSE_PAGE),
            [`POST ${BOOKKEEPING_BASE_URL}/expense-receipts`]: { status: 201, body: { id: 'receipt-2' } },
            [`POST ${BOOKKEEPING_BASE_URL}/expenses`]: { status: 201, body: toJson({ ...DRAFT_EXPENSE, supplierId: SUPPLIER_ID }) }
        });

        const created: TestRequest | undefined = requests.find(request => request.request.url === `${BOOKKEEPING_BASE_URL}/expenses` && request.request.method === 'POST');
        // what only the e-invoice states isn't saved
        expect(created?.request.body).toEqual({
            supplierId: SUPPLIER_ID,
            supplier: { ...SUPPLIER, countryId: 'DE' },
            documentNumber: 'EP-2026-051',
            documentDate: new Date('2026-04-10T00:00:00.000Z'),
            dueDate: new Date('2026-05-10T00:00:00.000Z'),
            // the day the e-invoice names, which the last day is as well
            performanceStart: new Date('2026-04-08T00:00:00.000Z'),
            performanceEnd: new Date('2026-04-08T00:00:00.000Z'),
            totals: [{ rate: 19, net: '200.00', tax: '38.00' }, { rate: 7, net: '50.00', tax: '3.50' }],
            /* eslint-disable unicorn/no-null -- the api takes null for the account of the expense */
            items: [
                { description: 'Copy paper', rate: 19, net: '200.00', tax: '38.00', accountId: null },
                { description: 'Manual', rate: 7, net: '50.00', tax: '3.50', accountId: null }
            ],
            /* eslint-enable unicorn/no-null */
            currency: 'EUR',
            accountId: ACCOUNT_IDS.rent,
            receiptId: 'receipt-2'
        });
    });

    test('says why an e-invoice isn\'t filled in, changes nothing for a file without one, and fills in a missing supplier', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        const getReceiptText: () => string = () => BookkeepingTestingUtilities.getText(dialog.querySelector('ngx-entity-file-field'));
        const message: string = 'The e-invoice needs to be an invoice, as a credit note is not recorded as an expense.';

        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['%PDF-1.4'], 'credit-note.pdf', { type: 'application/pdf' }));
        const refusal: ErrorResponseBody = { status: 400, name: 'BadRequestError', message, paragraphs: [message] };
        await BookkeepingTestingUtilities.settle(fixture, { ...getQuestions(), [PROPOSAL_PATH]: { status: 400, body: refusal } });
        expect(getReceiptText()).toContain(message);
        expect(FormTestingUtilities.findInput(dialog, 'documentNumber')?.value).toBe('');

        // an image isn't sent, and a pdf without an e-invoice is answered 415, which both show the hint again
        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['png'], 'receipt.png', { type: 'image/png' }));
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(getReceiptText()).toContain('The document of the expense, like the pdf of the invoice.');
        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['%PDF-1.4'], 'scan.pdf', { type: 'application/pdf' }));
        await BookkeepingTestingUtilities.settle(fixture, { ...getQuestions(), [PROPOSAL_PATH]: { status: 415 } });
        expect(getReceiptText()).toContain('The document of the expense, like the pdf of the invoice.');

        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['<Invoice/>'], 'ep-2026-051.xml', { type: '' }));
        await BookkeepingTestingUtilities.settle(fixture, { ...getQuestions(), [PROPOSAL_PATH]: { status: 200, body: toJson(E_INVOICE_PROPOSAL) } });
        expect(FormTestingUtilities.findInput(dialog, 'name')?.value).toBe('Example Paper GmbH');
        expect(FormTestingUtilities.findInput(dialog, 'vatId')?.value).toBe('DE111222333');
        expect(findCheckbox(dialog, 'Save for this supplier anyway')).toBeUndefined();
        expect(errors).toEqual([]);
    });

    test('offers the suppliers of the app, keeps a copy of the one chosen, and saves what the document states instead', async () => {
        provideSuppliers();
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        expect(FormTestingUtilities.findInput(dialog, 'name')).toBeNull();
        expect(findCheckbox(dialog, DIFFERS_LABEL)).toBeUndefined();
        // the form isn't saved without one
        await fillIn(fixture, dialog);
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        await BookkeepingTestingUtilities.choose(fixture, findSupplierInput(dialog), SUPPLIER.name);
        expect(getSupplierText(dialog)).toContain('2 Sample Road, 54321 Sample City Germany DE987654321');
        await toggle(fixture, dialog, DIFFERS_LABEL);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Sample Stationery Ltd.');
        await save(fixture, dialog);
        const body: unknown = await getSaved(fixture, 'POST');
        expect(body).toMatchObject({ supplierId: SUPPLIER_ID, supplier: { ...SUPPLIER, name: 'Sample Stationery Ltd.' } });
        expect(body).not.toHaveProperty('chosenSupplier');
        expect(errors).toEqual([]);
    });

    test('chooses the supplier an e-invoice names by its VAT ID', async () => {
        provideSuppliers([...SUPPLIER_OPTIONS, PAPER_OPTION]);
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        await chooseEInvoice(fixture, dialog);
        expect(findSupplierInput(dialog)?.value).toBe(PAPER_OPTION.label);
        expect(getSupplierText(dialog)).toContain('Example Paper GmbH Papierweg 3, 10115 Berlin, DE Germany DE111222333');
        expect(errors).toEqual([]);
    });

    test('offers to add the supplier an e-invoice names while it is missing', async () => {
        const addSupplier: Mock<(seller: ExpenseSupplierModel | undefined) => Promise<BookkeepingSupplierOption | undefined>> = vi.fn();
        provideSuppliers(SUPPLIER_OPTIONS, addSupplier);
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        await chooseEInvoice(fixture, dialog);
        expect(getSupplierText(dialog)).toContain('The e-invoice is from Example Paper GmbH, who isn\'t among your suppliers yet.');
        expect(findCheckbox(dialog, 'Save for this supplier anyway')).toBeUndefined();

        // cancelled, then added
        await BookkeepingTestingUtilities.choose(fixture, findSupplierInput(dialog), 'Add supplier');
        await BookkeepingTestingUtilities.settle(fixture, getQuestions());
        expect(findSupplierInput(dialog)?.value).toBe('');
        addSupplier.mockResolvedValue(PAPER_OPTION);
        await BookkeepingTestingUtilities.choose(fixture, findSupplierInput(dialog), 'Add supplier');
        await BookkeepingTestingUtilities.settle(fixture, getQuestions());
        expect(addSupplier.mock.calls).toEqual([[toJson(E_INVOICE_PROPOSAL.supplier)], [toJson(E_INVOICE_PROPOSAL.supplier)]]);
        expect(findSupplierInput(dialog)?.value).toBe(PAPER_OPTION.label);
        // the copy is what the document states, not what the app calls the supplier
        expect(getSupplierText(dialog)).toContain('Example Paper GmbH Papierweg 3, 10115 Berlin, DE Germany DE111222333');
        expect(findCheckbox(dialog, 'Save for this supplier anyway')).toBeUndefined();
        await BookkeepingTestingUtilities.choose(fixture, findSupplierInput(dialog), SUPPLIER.name);
        expect(findCheckbox(dialog, 'Save for this supplier anyway')).toBeDefined();
        expect(errors).toEqual([]);
    });

    test('assigns a draft to another supplier of the app, and names the one of an expense that is only read', async () => {
        provideSuppliers([...SUPPLIER_OPTIONS, PAPER_OPTION]);
        const [fixture] = await render();
        const recorded: HTMLDialogElement = await openRow(fixture, RECORDED_EXPENSE.documentNumber);
        expect(findSupplierInput(recorded)).toBeUndefined();
        expect(getSupplierText(recorded)).toContain(RECORDED_EXPENSE.supplier.name);
        expect(findCheckbox(recorded, DIFFERS_LABEL)).toBeUndefined();
        await leave(recorded, 'Close');

        const dialog: HTMLDialogElement = await openRow(fixture, DRAFT_EXPENSE.documentNumber);
        // the draft names no supplier of the app yet, but keeps what its document states
        await BookkeepingTestingUtilities.choose(fixture, findSupplierInput(dialog), PAPER_OPTION.label);
        await save(fixture, dialog);
        expect(await getSaved(fixture, 'PUT')).toMatchObject({ supplierId: PAPER_OPTION.id, supplier: PAPER_OPTION.supplier });
    });

    test('adds up the items of a receipt typed by their gross, posts one on another account, and takes the VAT the document states', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        const type: typeof BookkeepingTestingUtilities.type = async (...values) => await BookkeepingTestingUtilities.type(...values);
        await type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Example Offices Ltd.');
        await type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'SS-119');
        await type(fixture, FormTestingUtilities.findInput(dialog, 'performanceStart'), '04/01/2026');
        await BookkeepingTestingUtilities.select(fixture, dialog, 'Account', '4210 Rent');
        // one item is on the account of the expense, so nothing is asked about it
        expect(findCheckbox(dialog, ACCOUNTS_DIFFER_LABEL)).toBeUndefined();
        FormTestingUtilities.click(dialog, 'Add an item');
        await BookkeepingTestingUtilities.render(fixture);
        for (const [index, gross] of ['11.90', '119'].entries()) {
            await type(fixture, findAmounts(dialog, 'VAT rate in %')[index], '19');
            await type(fixture, findAmounts(dialog, 'Gross')[index], gross);
        }
        expect(findAmounts(dialog, 'Net').map(({ value }) => value)).toEqual(['10', '100']);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe('Net €110.00 VAT 19 % €20.90 Gross €130.90');

        await toggle(fixture, dialog, ACCOUNTS_DIFFER_LABEL);
        // the accounts the new fields offer
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        const accounts: HTMLInputElement[] = [...dialog.querySelectorAll('ui-input-select')]
            .filter(field => BookkeepingTestingUtilities.getText(field.querySelector('label')) === 'Account')
            .flatMap(field => field.querySelector('input') ?? []);
        expect(accounts).toHaveLength(2);
        await BookkeepingTestingUtilities.choose(fixture, accounts[1], '0410 Office equipment');

        // more than the rounding of a supplier explains isn't saved
        await toggle(fixture, dialog, 'The document states a different VAT');
        const stated: HTMLInputElement | undefined = findAmounts(dialog, 'VAT').at(-1);
        expect(stated?.placeholder).toBe('20.90');
        await type(fixture, stated, '29');
        await save(fixture, dialog);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The VAT of 19 % is €20.90, and may only be a few cents off by rounding.');
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        // what was paid stays, so the 0.02 are taken off the largest item
        await type(fixture, stated, '20.92');
        await save(fixture, dialog);
        /* eslint-disable unicorn/no-null -- the api takes null for no description, and for the account of the expense */
        expect(await getSaved(fixture, 'POST')).toMatchObject({
            accountId: ACCOUNT_IDS.rent,
            totals: [{ rate: 19, net: '109.98', tax: '20.92' }],
            items: [
                { description: null, rate: 19, net: '10.00', tax: '1.90', accountId: null },
                // 99.98 x 19 % = 18.9962, which it is a cent off at most
                { description: null, rate: 19, net: '99.98', tax: '19.01', accountId: OFFICE_EQUIPMENT.id }
            ]
        });
        /* eslint-enable unicorn/no-null */
        expect(errors).toEqual([]);
    });

    test('asks why an expense without VAT states none, and shows the VAT the company owes itself', async () => {
        const [fixture, dialog] = await openHosting(EMPTY_PAGE, ['49']);

        // the country is one of the values of the supplier, here the one its VAT ID names
        expect(getSupplierText(dialog)).toBe('Supplier Example Hosting Ltd. 3 Sample Quay, Dublin Ireland IE1234567T');
        expect(FormTestingUtilities.findLabelledCombobox(dialog, COUNTRY_LABEL)).toBeUndefined();
        // nothing is saved without an answer
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        await chooseReason(fixture, dialog, 0, 'A service, you owe 19%');
        // 49 x 19 % = 9.31
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list')))
            .toBe('Net €49.00 Gross €49.00 VAT 19 % you owe yourself €9.31');
        await save(fixture, dialog);
        const reason: object = { vatKind: 'EU_SERVICE', owedRate: 19 };
        expect(await getSaved(fixture, 'POST')).toMatchObject({
            supplier: { ...HOSTING_SUPPLIER, countryId: 'IE' },
            totals: [{ rate: 0, net: '49.00', tax: '0.00', ...reason }],
            items: [{ rate: 0, net: '49.00', tax: '0.00', ...reason }]
        });
        expect(errors).toEqual([]);
    });

    test('fills in the country from the VAT ID the user types, until they choose another', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        const getCountry: () => string | undefined = () => FormTestingUtilities.findLabelledCombobox(dialog, 'Country')?.value;
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Example Hosting Ltd.');
        expect(getCountry()).toBe('');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'vatId'), 'IE1234567T');
        expect(getCountry()).toBe('Ireland');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'vatId'), 'DE123456789');
        expect(getCountry()).toBe('Germany');

        // a foreign company with a German VAT ID, which another digit doesn't move back
        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Country'), 'France');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'vatId'), 'DE123456780');
        expect(getCountry()).toBe('France');
        await fillIn(fixture, dialog);
        await save(fixture, dialog);
        const body: unknown = await getSaved(fixture, 'POST');
        // eslint-disable-next-line unicorn/no-null -- the api takes null for what the document doesn't state
        expect(body).toMatchObject({ supplier: { name: 'Example Hosting Ltd.', address: null, vatId: 'DE123456780', countryId: 'FR' } });
    });

    test('gives the supplier the country the user says for the reason, where nothing else does', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Example Hosting Ltd.');
        await fillIn(fixture, dialog);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'VAT rate in %'), '0');
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(), [QUESTION_PATH]: { status: 200, body: toJson(VAT_COUNTRY_QUESTION) } });
            expect(FormTestingUtilities.findLabelledCombobox(dialog, COUNTRY_LABEL)).toBeDefined();
        }, DIALOG_TIMEOUT);

        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, COUNTRY_LABEL), 'Ireland');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Country')?.value).toBe('Ireland');
        await chooseReason(fixture, dialog, 0, 'Something without German VAT');
        await save(fixture, dialog);
        expect(await getSaved(fixture, 'POST')).toMatchObject({ supplier: { countryId: 'IE' }, totals: [{ rate: 0, vatKind: 'NONE' }] });
    });

    test('proposes the reason of the last expense of the supplier', async () => {
        const [fixture, dialog] = await openHosting({ items: [HOSTING_EXPENSE], totalAmount: 1 }, ['49']);

        expect(getReasons(dialog)).toEqual(['A service, you owe 19%']);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The VAT treatment is filled in as for EH-2026-03, the last document of this supplier.');
        await save(fixture, dialog);
        expect(await getSaved(fixture, 'POST')).toMatchObject({ totals: [{ rate: 0, vatKind: 'EU_SERVICE', owedRate: 19 }] });
    });

    test('gives the items without VAT the reason the user chooses for one, and lets another have its own', async () => {
        const page: PaginationResult<ExpenseModel> = { items: [HOSTING_EXPENSE], totalAmount: 1 };
        const [fixture, dialog] = await openHosting(page, ['49', '80', '1']);
        const proposal: string = 'The VAT treatment is filled in as for EH-2026-03';
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(proposal);

        await chooseReason(fixture, dialog, 0, 'A service, you owe 7%');
        expect(getReasons(dialog)).toEqual(['A service, you owe 7%', 'A service, you owe 7%', 'A service, you owe 7%']);
        expect(BookkeepingTestingUtilities.getText(dialog)).not.toContain(proposal);
        await chooseReason(fixture, dialog, 2, 'A service, you owe 19%');
        await chooseReason(fixture, dialog, 1, 'Something without German VAT');
        await chooseReason(fixture, dialog, 0, 'A service, you owe 19%');
        expect(getReasons(dialog)).toEqual(['A service, you owe 19%', 'Something without German VAT', 'A service, you owe 19%']);

        await save(fixture, dialog);
        /* eslint-disable unicorn/no-null -- the api takes null for a kind without VAT the company owes */
        expect(await getSaved(fixture, 'POST')).toMatchObject({
            totals: [
                { rate: 0, net: '50.00', vatKind: 'EU_SERVICE', owedRate: 19 },
                { rate: 0, net: '80.00', vatKind: 'NONE', owedRate: null }
            ],
            items: [
                { net: '49.00', vatKind: 'EU_SERVICE', owedRate: 19 },
                { net: '80.00', vatKind: 'NONE', owedRate: null },
                { net: '1.00', vatKind: 'EU_SERVICE', owedRate: 19 }
            ]
        });
        /* eslint-enable unicorn/no-null */
    });

    test('keeps the different reasons of a draft it opens', async () => {
        const items: ExpenseModel['items'] = [
            { rate: 0, net: '49', tax: '0', vatKind: 'EU_SERVICE', owedRate: 19 },
            { rate: 0, net: '20', tax: '0', vatKind: 'EU_SERVICE', owedRate: 7 },
            { rate: 0, net: '300', tax: '0', vatKind: 'NONE' }
        ];
        const draft: ExpenseModel = { ...DRAFT_EXPENSE, supplier: { ...HOSTING_SUPPLIER, countryId: 'IE' }, items, totals: items };
        const [fixture] = await render(true, { items: [draft], totalAmount: 1 });
        const dialog: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());
            expect(getReasons(dialog)).toEqual(['A service, you owe 19%', 'A service, you owe 7%', 'Something without German VAT']);
        }, DIALOG_TIMEOUT);

        // 49 x 19 % = 9.31, and 20 x 7 % = 1.40
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list')))
            .toBe('Net €369.00 Gross €369.00 VAT 19 % you owe yourself €9.31 VAT 7 % you owe yourself €1.40');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'EO-2026-04a');
        await save(fixture, dialog);
        expect(await getSaved(fixture, 'PUT')).toMatchObject({
            totals: [
                { net: '49.00', vatKind: 'EU_SERVICE', owedRate: 19 },
                { net: '20.00', vatKind: 'EU_SERVICE', owedRate: 7 },
                { net: '300.00', vatKind: 'NONE' }
            ]
        });
    });

    test('takes the reason an e-invoice states', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        const proposal: ExpenseReceiptProposalModel = {
            ...E_INVOICE_PROPOSAL,
            totals: [{ rate: 0, net: '250', tax: '0', vatKind: 'REVERSE_CHARGE', owedRate: 19 }],
            items: [{ description: 'Scaffolding', rate: 0, net: '250', tax: '0', vatKind: 'REVERSE_CHARGE', owedRate: 19 }]
        };
        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['<Invoice/>'], 'ep-2026-051.xml', { type: 'text/xml' }));
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, {
                ...getAnswers(),
                [QUESTION_PATH]: { status: 200, body: toJson(VAT_DOMESTIC_QUESTION) },
                [PROPOSAL_PATH]: { status: 200, body: toJson(proposal) }
            });
            expect(getReasons(dialog)).toEqual(['You owe the VAT, you owe 19%']);
        }, DIALOG_TIMEOUT);

        // the country its VAT ID names, which the supplier states now
        expect(FormTestingUtilities.findLabelledCombobox(dialog, 'Country')?.value).toBe('Germany');
        expect(FormTestingUtilities.findLabelledCombobox(dialog, COUNTRY_LABEL)).toBeUndefined();
        // 250 x 19 % = 47.50
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toContain('VAT 19 % you owe yourself €47.50');
    });

    test('takes the bill of a carrier with import VAT, and says what of it is deducted', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        const proposal: ExpenseReceiptProposalModel = {
            ...E_INVOICE_PROPOSAL,
            totals: [{ rate: 19, net: '10', tax: '1.90' }, { rate: 0, net: '57', tax: '0' }],
            items: [{ description: 'Fee', rate: 19, net: '10', tax: '1.90' }, { description: 'Import VAT', rate: 0, net: '57', tax: '0' }]
        };
        const answers: ReturnType<typeof getAnswers> = {
            ...getAnswers(),
            [QUESTION_PATH]: { status: 200, body: toJson(VAT_DOMESTIC_QUESTION) },
            [PROPOSAL_PATH]: { status: 200, body: toJson(proposal) }
        };
        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['<Invoice/>'], 'carrier.xml', { type: 'text/xml' }));
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(findReasons(dialog)).toHaveLength(1);
        }, DIALOG_TIMEOUT);
        await chooseReason(fixture, dialog, 1, 'Import VAT');

        const summary: string = BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'));
        // 10.00 + 1.90 + 57.00
        expect(summary).toContain('€68.90 Import VAT, which you deduct €57.00');
        expect(summary).not.toContain('you owe yourself');
    });

    test('shows the reason of a recorded expense to read it', async () => {
        const page: PaginationResult<ExpenseModel> = { items: [HOSTING_EXPENSE], totalAmount: 1 };
        const [fixture] = await render(true, page);
        const dialog: HTMLDialogElement = await openRow(fixture, 'EH-2026-03');

        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
            expect(getReasons(dialog)).toEqual(['A service, you owe 19%']);
        }, DIALOG_TIMEOUT);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ngx-vat-reason'))).toBe('');
    });

    test('asks what the VAT is that a supplier from abroad states, and how something of more than a year was supplied', async () => {
        const answers: ReturnType<typeof getAnswers> = {
            ...getAnswers(EMPTY_PAGE),
            [`${QUESTION_PATH}?rate=19`]: { status: 200, body: toJson(VAT_EU_TAXED_QUESTION) }
        };
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        fixture.componentRef.setInput('supplierId', HOSTING_SUPPLIER_ID);
        fixture.componentRef.setInput('supplier', HOSTING_SUPPLIER);
        await BookkeepingTestingUtilities.settle(fixture, answers);
        FormTestingUtilities.click(fixture.nativeElement as HTMLElement, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture, EMPTY_PAGE);
        await fillIn(fixture, dialog);
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(findReasons(dialog)).toHaveLength(1);
        }, DIALOG_TIMEOUT);
        await chooseReason(fixture, dialog, 0, 'A service, you owe 19%');
        // 10 x 19 % = 1.90, once to the supplier and once to the tax office
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list')))
            .toBe('Net €10.00 VAT 19 % €1.90 Gross €11.90 VAT 19 % you owe yourself €1.90');

        // from April 1 on: a year, and one day more
        const findContinuity: () => HTMLSelectElement | undefined = () => FormTestingUtilities.findLabelledSelect(dialog, 'How it was supplied');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceEnd'), '03/31/2027');
        expect(findContinuity()).toBeUndefined();
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceEnd'), '04/01/2027');
        expect(findContinuity()?.required).toBe(true);
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        await BookkeepingTestingUtilities.select(fixture, dialog, 'How it was supplied', 'All the time, like hosting or a support contract');
        await save(fixture, dialog);
        expect(await getSaved(fixture, 'POST')).toMatchObject({
            isContinuous: true,
            totals: [{ rate: 19, net: '10.00', tax: '1.90', vatKind: 'EU_SERVICE', owedRate: 19 }]
        });
        expect(errors).toEqual([]);
    });

    test('saves an expense without VAT without a reason for an api that doesn\'t ask for one', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Sample Post');
        await fillIn(fixture, dialog);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'VAT rate in %'), '0');
        await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(), [QUESTION_PATH]: { status: 404 } });

        await save(fixture, dialog);
        expect(await getSaved(fixture, 'POST')).toMatchObject({
            // eslint-disable-next-line unicorn/no-null -- the api takes null for what the document doesn't state
            supplier: { name: 'Sample Post', address: null, vatId: null },
            totals: [{ rate: 0, net: '10.00', tax: '0.00' }]
        });
        expect(errors).toEqual([]);
    });

    test('takes a document in another currency, and shows the rate it is converted at and what its total is about', async () => {
        const [fixture, dialog, rates] = await openInCurrency('USD US Dollar');

        // the day what it is for was done, which is before the one of the document, today
        expect(rates.map(({ request }) => request.params.toString())).toEqual(['currency=USD&day=2026-04-01']);
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe('Net $10.00 VAT 19 % $1.90 Gross $11.90');
        // 11.90 / 1.1698 = 10.1727
        expect(getExchangeText(dialog)).toBe('Exchange rate 1 EUR = 1.1698 USD on 04/01/2026 Gross in EUR about €10.17');

        // another amount asks for no rate again, another day does
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'Net'), '100');
        // 119 / 1.1698 = 101.7268
        expect(getExchangeText(dialog)).toContain('about €101.73');
        TestBed.inject(HttpTestingController).expectNone(({ url }) => url.endsWith('/exchange-rate'));
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentDate'), '03/30/2026');
        const later: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        expect(later.map(({ request }) => request.params.get('day'))).toContain('2026-03-30');
        // the day what it is for was done alone, while the document stays
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'performanceStart'), '03/27/2026');
        const earlier: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        expect(earlier.map(({ request }) => request.params.get('day'))).toContain('2026-03-27');

        await save(fixture, dialog);
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a rate that is published
        await expect(getSaved(fixture, 'POST')).resolves.toMatchObject({ currency: 'USD', exchangeRate: null, totals: [{ net: '100.00', tax: '19.00' }] });
    });

    test('asks for the rate of a currency none is published of, which another currency drops', async () => {
        const [fixture, dialog] = await openInCurrency('MVR Maldivian Rufiyaa');
        const label: string = 'How much MVR is 1 EUR?';

        expect(getExchangeText(dialog)).toContain('No rate of MVR is published.');
        await save(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, label), '18.0125');
        // 11.90 / 18.0125 = 0.6606
        expect(getExchangeText(dialog)).toContain('Gross in EUR about €0.66');

        await chooseCurrency(fixture, dialog, 'EUR Euro');
        await chooseCurrency(fixture, dialog, 'MVR Maldivian Rufiyaa');
        expect(FormTestingUtilities.findLabelledInput(dialog, label)?.value).toBe('');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, label), '18.0125');
        await save(fixture, dialog);
        await expect(getSaved(fixture, 'POST')).resolves.toMatchObject({ currency: 'MVR', exchangeRate: '18.0125' });
    });

    test('names no rate for a document in the currency of the books', async () => {
        const [fixture, dialog] = await openInCurrency('USD US Dollar');
        await chooseCurrency(fixture, dialog, 'EUR Euro');
        await save(fixture, dialog);

        const data: unknown = await getSaved(fixture, 'POST');
        expect(data).toMatchObject({ currency: 'EUR' });
        expect(data).not.toHaveProperty('exchangeRate');
    });

    test('hands a rate that can\'t be loaded to the error handler, and saves the draft without one', async () => {
        const [fixture, dialog] = await openInCurrency('USD US Dollar');
        await BookkeepingTestingUtilities.select(fixture, dialog, 'Currency', 'GBP British Pound');
        await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(), [RATE_PATH]: { status: 503 } });

        expect(errors).toEqual([expect.any(HttpErrorResponse)]);
        expect(getExchangeText(dialog)).toBe('');
        await save(fixture, dialog);
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a rate that isn't entered
        await expect(getSaved(fixture, 'POST')).resolves.toMatchObject({ currency: 'GBP', exchangeRate: null });
    });

    test('changes the currency of a draft', async () => {
        const [fixture] = await render();
        const dialog: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        await chooseCurrency(fixture, dialog, 'USD US Dollar');
        await save(fixture, dialog);

        await expect(getSaved(fixture, 'PUT')).resolves.toMatchObject({ currency: 'USD', totals: [{ rate: 19, net: '1000.00', tax: '190.00' }] });
    });

    test('drops the rate a draft was given by hand once one is published, which the api refuses then', async () => {
        const draft: ExpenseModel = { ...DRAFT_EXPENSE, currency: 'USD', exchange: { rate: '1.2', vatRates: [], isVatOpen: false } };
        const [fixture] = await render(true, { items: [draft], totalAmount: 1 });
        const dialog: HTMLDialogElement = await openRow(fixture, 'EO-2026-04');
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, getAnswers());
            expect(getExchangeText(dialog)).toContain('1 EUR = 1.1698 USD on 04/01/2026');
        }, DIALOG_TIMEOUT);

        await save(fixture, dialog);
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a rate that is published
        await expect(getSaved(fixture, 'PUT')).resolves.toMatchObject({ currency: 'USD', exchangeRate: null });
    });

    test('shows the rates a recorded expense was posted at, its total in its currency, and asks for them again to correct it', async () => {
        const recorded: ExpenseModel = {
            ...RECORDED_EXPENSE,
            currency: 'USD',
            exchange: {
                rate: '1.15',
                ratedOn: new Date('2026-03-18T00:00:00.000Z'),
                vatRates: [{ month: new Date('2026-03-01T00:00:00.000Z'), rate: '1.1455', isLater: false }],
                isVatOpen: false
            }
        };
        const page: PaginationResult<ExpenseModel> = { items: [recorded], totalAmount: 1 };
        const [fixture, root] = await render(true, page);
        expect(getRows(root)).toEqual(['03/20/2026 Sample Stationery Inc. SS-118 Recorded $140.40']);

        const resolveExchangeRate: Mock<BookkeepingService['resolveExchangeRate']> = vi.spyOn(TestBed.inject(BookkeepingService), 'resolveExchangeRate');
        const dialog: HTMLDialogElement = await openRow(fixture, 'SS-118');
        await vi.waitFor(() => {
            TestBed.tick();
            // 140.40 / 1.15 = 122.0870
            expect(getExchangeText(dialog)).toBe(
                'Exchange rate 1 EUR = 1.15 USD on 03/18/2026 Rate for the VAT of March 2026 1 EUR = 1.1455 USD Gross in EUR about €122.09'
            );
        }, DIALOG_TIMEOUT);
        expect(resolveExchangeRate).not.toHaveBeenCalled();

        findMenuItem(dialog, 'Correct')?.click();
        const correction: HTMLDialogElement = await waitForDialog(fixture, page, dialog);
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, getAnswers(page));
            expect(getExchangeText(correction)).toContain('1 EUR = 1.1698 USD on 04/01/2026');
        }, DIALOG_TIMEOUT);
        expect(resolveExchangeRate).toHaveBeenCalledWith('USD', new Date('2026-03-18T00:00:00.000Z'));
    });

    test('fills in the currency and the items of an e-invoice in another currency', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New expense');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        await BookkeepingTestingUtilities.chooseFile(fixture, dialog, new File(['<Invoice/>'], 'ep-2026-051.xml', { type: 'text/xml' }));
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, {
                ...getAnswers(),
                [PROPOSAL_PATH]: { status: 200, body: toJson({ ...E_INVOICE_PROPOSAL, currency: 'USD' }) }
            });
            expect(getExchangeText(dialog)).toContain('1 EUR = 1.1698 USD');
        }, DIALOG_TIMEOUT);

        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('ui-data-list'))).toBe('Net $250.00 VAT 19 % $38.00 VAT 7 % $3.50 Gross $291.50');
    });

    test('corrects a recorded expense by the one the form states, starting with its values', async () => {
        const [fixture] = await render();

        const expense: HTMLDialogElement = await openRow(fixture, 'SS-118');
        findMenuItem(expense, 'Correct')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, EXPENSE_PAGE, expense);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The correction is recorded in place of the expense');
        expect(FormTestingUtilities.findInput(dialog, 'documentNumber')?.value).toBe('SS-118');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'SS-118b');
        await save(fixture, dialog, 'Correct');
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.recorded}/correction` });
        // eslint-disable-next-line unicorn/no-null -- the api takes null for an expense without a receipt
        expect(request.request.body).toMatchObject({ documentNumber: 'SS-118b', totals: [{ rate: 19, net: '100.00', tax: '19.00' }, { rate: 7, net: '20.00', tax: '1.40' }], receiptId: null });
        // without a supplierId, the correction takes the one of the expense it corrects
        expect(request.request.body).not.toHaveProperty('supplierId');
        request.flush(toJson({ ...RECORDED_EXPENSE, id: 'corr', documentNumber: 'SS-118b', correctsExpenseId: EXPENSE_IDS.recorded }));
        await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(),
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.recorded}`]: { status: 200, body: toJson({ ...RECORDED_EXPENSE, correctedByExpenseId: 'corr' }) }
        });

        // the form closed, and the dialog of the expense shows it as the server has it now
        await vi.waitFor(() => expect(findDialog()).toBe(expense));
    });

    test('records a recorded expense on an asset account as a fixed asset, starting with what the api proposes', async () => {
        // bought in a currency without decimals, while the asset costs what was posted in the one of the books
        const laptop: ExpenseModel = { ...LAPTOP_EXPENSE, currency: 'JPY' };
        const page: PaginationResult<ExpenseModel> = { items: [laptop, RECORDED_EXPENSE], totalAmount: 2 };
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        fixture.componentRef.setInput('canManage', false);
        fixture.componentRef.setInput('canManageFixedAssets', true);
        await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(page),
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.recorded}`]: { status: 200, body: toJson(RECORDED_EXPENSE) },
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.laptop}`]: { status: 200, body: toJson(laptop) }
        });

        // only an expense on an asset account bought one
        const rent: HTMLDialogElement = await openRow(fixture, 'SS-118');
        expect(getMenuItems(rent).map(item => item.textContent.trim())).toEqual(['Receipt']);
        await leave(rent, 'Close');

        const expense: HTMLDialogElement = await openRow(fixture, 'SC-2024-311');
        expect(getMenuItems(expense).map(item => item.textContent.trim())).toEqual(['Receipt', 'Record as fixed asset']);
        findMenuItem(expense, 'Record as fixed asset')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        controller.expectOne(request => request.url === `${BOOKKEEPING_BASE_URL}/fixed-assets/proposal`
            && request.params.get('expenseId') === EXPENSE_IDS.laptop).flush(toJson(LAPTOP_PROPOSAL));
        const dialog: HTMLDialogElement = await waitForDialog(fixture, page, expense, 'Useful life in months');
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Record SC-2024-311 as a fixed asset');
        expect(FormTestingUtilities.findInput(dialog, 'name')?.value).toBe('Sample Computers Ltd. SC-2024-311');
        expect(FormTestingUtilities.findInput(dialog, 'cost')?.value).toBe('1438.63');

        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Laptop');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'usefulLifeMonths'), '36');
        dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        // the question before the asset is recorded, whose depreciation is then posted
        const question: HTMLDialogElement = await vi.waitFor(() => {
            const opened: HTMLDialogElement | undefined = findDialog();
            expect(opened).not.toBe(dialog);
            return opened ?? dialog;
        });
        expect(BookkeepingTestingUtilities.getText(question)).toContain('Its depreciation is posted once a month has ended.');
        FormTestingUtilities.click(question, 'Save');
        await BookkeepingTestingUtilities.render(fixture);

        const request: TestRequest = controller.expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fixed-assets` });
        expect(toJson(request.request.body)).toEqual({
            name: 'Laptop',
            accountId: OFFICE_EQUIPMENT.id,
            acquisitionDate: '2024-08-08T00:00:00.000Z',
            cost: '1438.63',
            usefulLifeMonths: 36,
            expenseId: EXPENSE_IDS.laptop
        });
    });
});