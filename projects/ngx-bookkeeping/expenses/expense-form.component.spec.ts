import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';
import { ErrorResponseBody, ExpenseDataModel, ExpenseModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, DRAFT_EXPENSE, EXPENSE_IDS, NEW_EXPENSE, RECORDED_EXPENSE, toJson } from '../fixtures/bookkeeping.fixtures';
import { ExpenseFormComponent } from './expense-form.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-expense-form [expense]="expense()" [correcting]="correcting()" (saved)="saved.push($event)" />',
    imports: [ExpenseFormComponent]
})
class HostComponent {
    readonly expense: InputSignal<ExpenseModel | undefined> = input<ExpenseModel | undefined>(undefined);
    readonly correcting: InputSignal<boolean> = input(false);
    readonly saved: ExpenseModel[] = [];
}

const RECEIPT_ID: string = 'c0000001-0000-4000-8000-000000000009';

async function render(
    expense: ExpenseModel | undefined = undefined,
    correcting: boolean = false
): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('expense', expense);
    fixture.componentRef.setInput('correcting', correcting);
    await BookkeepingTestingUtilities.settle(fixture, BookkeepingTestingUtilities.getBookAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

// the inputs of the amounts of a rate, which share their labels with those of the other rates.
function findTotalInput(root: HTMLElement, index: number, label: string): HTMLInputElement | undefined {
    const total: HTMLElement | undefined = [...root.querySelectorAll<HTMLElement>('fieldset fieldset')][index];
    return total == undefined ? undefined : FormTestingUtilities.findLabelledInput(total, label);
}

async function typeTotal(fixture: ComponentFixture<HostComponent>, index: number, values: Record<string, string>): Promise<void> {
    for (const [label, value] of Object.entries(values)) {
        await BookkeepingTestingUtilities.type(fixture, findTotalInput(fixture.nativeElement as HTMLElement, index, label), value);
    }
}

// what the native picker does once the user picked a file: the file is the input's, and it says so with change.
async function chooseReceipt(fixture: ComponentFixture<HostComponent>, file: File): Promise<void> {
    const receipt: HTMLInputElement | null = (fixture.nativeElement as HTMLElement).querySelector('ui-input-file input[type="file"]');
    if (receipt == undefined) {
        throw new Error('There is no input of the receipt.');
    }
    Object.defineProperty(receipt, 'files', { value: [file], configurable: true });
    receipt.dispatchEvent(new Event('change'));
    await BookkeepingTestingUtilities.render(fixture);
}

async function fillNewExpense(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<void> {
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'supplierName'), 'Example Offices Ltd.');
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'documentNumber'), 'EO-2026-05');
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'documentDate'), '05/01/2026');
    await BookkeepingTestingUtilities.choose(fixture, root.querySelector('ui-input-autocomplete input'), '4210 Rent');
    await typeTotal(fixture, 0, { 'VAT rate in %': '19', Net: '1000' });
}

function expectRequest(method: string, path: string): TestRequest {
    return TestBed.inject(HttpTestingController).expectOne({ method, url: `${BOOKKEEPING_BASE_URL}/${path}` });
}

describe('ExpenseFormComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
    });

    test('suggests the VAT of each rate from its net, keeps the VAT the document states, and adds up the total', async () => {
        const [fixture, root] = await render();

        await typeTotal(fixture, 0, { 'VAT rate in %': '19', Net: '1000' });
        expect(findTotalInput(root, 0, 'VAT')?.value).toBe('190');
        FormTestingUtilities.click(root, 'Add a VAT rate');
        await BookkeepingTestingUtilities.render(fixture);
        await typeTotal(fixture, 1, { 'VAT rate in %': '7', Net: '20.05' });
        // 1.4035 rounds to the cent
        expect(findTotalInput(root, 1, 'VAT')?.value).toBe('1.4');
        await typeTotal(fixture, 1, { VAT: '1.41', Net: '30' });
        expect(findTotalInput(root, 1, 'VAT')?.value).toBe('1.41');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('Total €1,221.41');

        // emptied, it follows the net again
        await typeTotal(fixture, 1, { VAT: '' });
        expect(findTotalInput(root, 1, 'VAT')?.value).toBe('2.1');
    });

    test('enters a new expense as a draft with the receipt the user chose, which it uploads first', async () => {
        const [fixture, root] = await render();
        expect(root.querySelector('ui-heading')?.textContent.trim()).toBe('New expense');

        await fillNewExpense(fixture, root);
        await chooseReceipt(fixture, new File(['%PDF-1.4'], 'rent-may.pdf', { type: 'application/pdf' }));
        FormTestingUtilities.click(root, 'Save draft');
        await BookkeepingTestingUtilities.render(fixture);
        const upload: TestRequest = expectRequest('POST', 'expense-receipts');
        expect(upload.request.body instanceof FormData && upload.request.body.get('file') instanceof File).toBe(true);
        upload.flush({ id: RECEIPT_ID });
        await BookkeepingTestingUtilities.render(fixture);
        const create: TestRequest = expectRequest('POST', 'expenses');
        expect(toJson(create.request.body)).toEqual(toJson({ ...NEW_EXPENSE, receiptId: RECEIPT_ID }));
        const saved: ExpenseModel = { ...DRAFT_EXPENSE, id: EXPENSE_IDS.recorded, documentNumber: 'EO-2026-05', receiptId: RECEIPT_ID };
        create.flush(toJson(saved));
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(fixture.componentInstance.saved.map(expense => expense.documentNumber)).toEqual(['EO-2026-05']);
    });

    test('shows the message of the api when it refuses the expense, and uploads the receipt only once', async () => {
        const [fixture, root] = await render();
        await fillNewExpense(fixture, root);
        await chooseReceipt(fixture, new File(['%PDF-1.4'], 'rent-may.pdf', { type: 'application/pdf' }));

        FormTestingUtilities.click(root, 'Save draft');
        await BookkeepingTestingUtilities.render(fixture);
        expectRequest('POST', 'expense-receipts').flush({ id: RECEIPT_ID });
        await BookkeepingTestingUtilities.render(fixture);
        const message: string = 'The books have no open account 9f8e7d6c.';
        const body: ErrorResponseBody = { status: 400, name: 'BadRequestError', message, paragraphs: [message] };
        expectRequest('POST', 'expenses').flush(body, { status: 400, statusText: 'Bad Request' });
        await BookkeepingTestingUtilities.settle(fixture, {});
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe(`Error ${message}`);

        FormTestingUtilities.click(root, 'Save draft');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expense-receipts` });
        expect(expectRequest('POST', 'expenses').request.body).toMatchObject({ receiptId: RECEIPT_ID });
    });

    test('doesn\'t save a rate entered twice', async () => {
        const [fixture, root] = await render();
        await fillNewExpense(fixture, root);

        FormTestingUtilities.click(root, 'Add a VAT rate');
        await BookkeepingTestingUtilities.render(fixture);
        await typeTotal(fixture, 1, { 'VAT rate in %': '19', Net: '20' });
        FormTestingUtilities.click(root, 'Save draft');
        await BookkeepingTestingUtilities.render(fixture);

        expect(root.textContent).toContain('Each VAT rate is entered once.');
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
    });

    test('corrects a recorded expense by the one the form states, starting with its values', async () => {
        const [fixture, root] = await render(RECORDED_EXPENSE, true);

        expect(root.querySelector('ui-heading')?.textContent.trim()).toBe('Correct SS-118');
        expect(root.textContent).toContain('The correction is recorded in place of the expense');
        expect([0, 1].map(index => findTotalInput(root, index, 'VAT')?.value)).toEqual(['19', '1.4']);
        await typeTotal(fixture, 0, { Net: '110' });
        // the VAT stated on the document stays
        expect(findTotalInput(root, 0, 'VAT')?.value).toBe('19');
        await typeTotal(fixture, 0, { VAT: '20.9' });
        FormTestingUtilities.click(root, 'Record the correction');
        await BookkeepingTestingUtilities.render(fixture);
        const correction: TestRequest = expectRequest('POST', `expenses/${EXPENSE_IDS.recorded}/correction`);

        // the values of the expense, but the totals the form states
        const { supplier, documentNumber, documentDate, dueDate, currency, accountId, receiptId } = RECORDED_EXPENSE;
        const expected: ExpenseDataModel = {
            supplier,
            documentNumber,
            documentDate,
            dueDate,
            totals: [{ rate: 19, net: '110.00', tax: '20.90' }, { rate: 7, net: '20.00', tax: '1.40' }],
            currency,
            accountId,
            receiptId
        };
        expect(toJson(correction.request.body)).toEqual(toJson(expected));
    });

    test('keeps the receipt of a draft it changes', async () => {
        const [fixture, root] = await render(DRAFT_EXPENSE);

        expect(root.querySelector('ui-heading')?.textContent.trim()).toBe('Edit EO-2026-04');
        expect(FormTestingUtilities.findInput(root, 'vatId')?.value).toBe('DE123456789');
        FormTestingUtilities.click(root, 'Save draft');
        await BookkeepingTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expense-receipts` });
        expect(expectRequest('PUT', `expenses/${EXPENSE_IDS.draft}`).request.body).toMatchObject({
            receiptId: EXPENSE_IDS.receipt,
            supplier: DRAFT_EXPENSE.supplier,
            dueDate: DRAFT_EXPENSE.dueDate
        });
    });
});