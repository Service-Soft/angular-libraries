import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookkeepingService, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorResponseBody, ExpenseModel, PaginationResult } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, CORRECTION_EXPENSE, DRAFT_EXPENSE, EXPENSE_IDS, EXPENSE_PAGE, RECORDED_EXPENSE, toJson } from '../fixtures/bookkeeping.fixtures';
import { ExpensesComponent } from './expenses.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-expenses [canManage]="canManage()" />',
    imports: [ExpensesComponent]
})
class HostComponent {
    readonly canManage: InputSignal<boolean> = input(true);
}

const EXPENSES_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/expenses`;

function getAnswers(page: PaginationResult<ExpenseModel> = EXPENSE_PAGE): Record<string, FakeAnswer> {
    return { ...BookkeepingTestingUtilities.getBookAnswers(), [EXPENSES_PATH]: { status: 200, body: toJson(page) } };
}

async function render(canManage: boolean = true): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('canManage', canManage);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
    return [fixture, fixture.nativeElement as HTMLElement, requests];
}

function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('li')].map(row => BookkeepingTestingUtilities.getText(row));
}

function findDialog(): HTMLDialogElement | undefined {
    return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? undefined;
}

// presses a button of a row, and waits for the dialog it opens.
async function openDialog(root: HTMLElement, label: string): Promise<HTMLDialogElement> {
    root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click();
    return await vi.waitFor(() => {
        TestBed.tick();
        const dialog: HTMLDialogElement | undefined = findDialog();
        if (dialog == undefined) {
            throw new Error('No dialog opened.');
        }
        return dialog;
    });
}

describe('ExpensesComponent', () => {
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
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    test('shows the first page of the expenses with their totals and states, and what each of them allows', async () => {
        const [, root, requests] = await render();

        expect(BookkeepingTestingUtilities.findRequest(requests, 'expenses')?.request.params.toString()).toBe('page=1&limit=20');
        expect(getRows(root)).toEqual([
            '04/01/2026 Example Offices Ltd. EO-2026-04 €1,190.00 Draft Due date: 04/15/2026 Receipt Edit Delete Record',
            '03/20/2026 Sample Stationery Inc. SS-118 €140.40 Recorded Correct',
            '03/02/2026 Sample Stationery Inc. SS-117 €59.50 Correction Correct'
        ]);
        expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-04-01');
        expect(root.querySelector('button[aria-label="Record EO-2026-04"]')).not.toBeNull();
    });

    test('says which expense corrects a recorded one, and offers no second correction of it', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        const corrected: ExpenseModel = { ...RECORDED_EXPENSE, correctedByExpenseId: EXPENSE_IDS.correction };
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: [corrected, CORRECTION_EXPENSE], totalAmount: 2 }));
        const root: HTMLElement = fixture.nativeElement as HTMLElement;

        expect(getRows(root)).toEqual([
            '03/20/2026 Sample Stationery Inc. SS-118 €140.40 Corrected by SS-117',
            '03/02/2026 Sample Stationery Inc. SS-117 €59.50 Correction Correct'
        ]);

        // the correction on another page
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'search'), 'SS-118');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: [corrected], totalAmount: 1 }));
        expect(getRows(root)).toEqual(['03/20/2026 Sample Stationery Inc. SS-118 €140.40 Corrected']);
    });

    test('only downloads receipts without the permission to manage expenses', async () => {
        const [, root] = await render(false);

        expect(getRows(root)).toEqual([
            '04/01/2026 Example Offices Ltd. EO-2026-04 €1,190.00 Draft Due date: 04/15/2026 Receipt',
            '03/20/2026 Sample Stationery Inc. SS-118 €140.40 Recorded',
            '03/02/2026 Sample Stationery Inc. SS-117 €59.50 Correction'
        ]);
        expect(FormTestingUtilities.getText(root, 'button:not([popovertarget])')).toBe('Receipt');
    });

    test('has the api search the expenses, starting over on the first page', async () => {
        const [fixture, root] = await render();

        root.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')?.click();
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...EXPENSE_PAGE, totalAmount: 41 }));
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'search'), ' SS-118 ');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: [RECORDED_EXPENSE], totalAmount: 1 }));

        expect(BookkeepingTestingUtilities.findRequest(requests, 'expenses')?.request.params.toString()).toBe('page=1&limit=20&search=SS-118');
        expect(getRows(root)).toEqual(['03/20/2026 Sample Stationery Inc. SS-118 €140.40 Recorded Correct']);
    });

    test('says when no expense matches', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: [], totalAmount: 0 }));

        expect(getRows(fixture.nativeElement as HTMLElement)).toEqual(['No expense matches.']);
    });

    test('downloads the receipt of an expense under the name the api gives it', async () => {
        // jsdom has no object urls, which saving a file in the browser takes, and doesn't follow links.
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:receipt'), revokeObjectURL: vi.fn() }));
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        const [fixture, root] = await render();

        root.querySelector<HTMLButtonElement>('button[aria-label="Download the receipt of EO-2026-04"]')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne(`${BOOKKEEPING_BASE_URL}/expense-receipts/${EXPENSE_IDS.receipt}/file`)
            .flush(new Blob(['%PDF-1.4']), { headers: new HttpHeaders({ 'content-disposition': 'attachment; filename="rent-april.pdf"' }) });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(saved).toEqual(['rent-april.pdf']);
    });

    test('records a draft once the user confirms, and loads the page again', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openDialog(root, 'Record EO-2026-04');
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Record this expense?');
        FormTestingUtilities.click(dialog, 'Record');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}/recording` })
            .flush(toJson({ ...DRAFT_EXPENSE, recordedAt: new Date('2026-04-02T10:00:00.000Z') }));
        const recorded: ExpenseModel = { ...DRAFT_EXPENSE, recordedAt: new Date('2026-04-02T10:00:00.000Z') };
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...EXPENSE_PAGE, items: [recorded] }));

        expect(BookkeepingTestingUtilities.findRequest(requests, 'expenses')).toBeDefined();
        // which loads the journal and the closing on the same page again
        expect(TestBed.inject(BookkeepingService).lastPosting()).toEqual(recorded);
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('EO-2026-04 was recorded.');
        expect(getRows(root)).toEqual(['04/01/2026 Example Offices Ltd. EO-2026-04 €1,190.00 Recorded Due date: 04/15/2026 Receipt Correct']);
    });

    test('deletes a draft once the user confirms, and neither records nor deletes when they cancel', async () => {
        const [fixture, root] = await render();

        let dialog: HTMLDialogElement = await openDialog(root, 'Record EO-2026-04');
        FormTestingUtilities.click(dialog, 'Cancel');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');

        dialog = await openDialog(root, 'Delete EO-2026-04');
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Delete this draft?');
        FormTestingUtilities.click(dialog, 'Delete');
        await BookkeepingTestingUtilities.render(fixture);
        HttpTestingUtilities.flushNoContent(TestBed.inject(HttpTestingController)
            .expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` }));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: EXPENSE_PAGE.items.slice(1), totalAmount: 2 }));

        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('EO-2026-04 was deleted.');
        expect(getRows(root)).toHaveLength(2);
    });

    test('steps back to the last page that has expenses once the page that shows has none left', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...EXPENSE_PAGE, totalAmount: 21 }));
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        root.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')?.click();
        const pageRequests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers({ items: [DRAFT_EXPENSE], totalAmount: 21 }));
        expect(BookkeepingTestingUtilities.findRequest(pageRequests, 'expenses')?.request.params.toString()).toBe('page=2&limit=20');

        const dialog: HTMLDialogElement = await openDialog(root, 'Delete EO-2026-04');
        FormTestingUtilities.click(dialog, 'Delete');
        await BookkeepingTestingUtilities.render(fixture);
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        HttpTestingUtilities.flushNoContent(controller.expectOne({ method: 'DELETE', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` }));
        await BookkeepingTestingUtilities.render(fixture);
        // the page it was on, which is empty now
        controller.expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/expenses?page=2&limit=20` })
            .flush(toJson({ items: [], totalAmount: 20 }));
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...EXPENSE_PAGE, totalAmount: 20 }));

        expect(BookkeepingTestingUtilities.findRequest(requests, 'expenses')?.request.params.toString()).toBe('page=1&limit=20');
        expect(getRows(root)).toHaveLength(3);
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('EO-2026-04 was deleted.');
    });

    test('shows the message of the api when it refuses to record a draft', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openDialog(root, 'Record EO-2026-04');
        FormTestingUtilities.click(dialog, 'Record');
        await BookkeepingTestingUtilities.render(fixture);
        const message: string = 'The day 2026-04-01 falls into no open fiscal year.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne(({ method }) => method === 'POST')
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe(`Error ${message}`);
        TestBed.inject(HttpTestingController).expectNone(({ method, url }) => method === 'GET' && url === `${BOOKKEEPING_BASE_URL}/expenses`);
    });

    test('changes a draft in the dialog of its form, and says it was saved', async () => {
        const [fixture, root] = await render();

        const dialog: HTMLDialogElement = await openDialog(root, 'Edit EO-2026-04');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        expect(dialog.querySelector('h2')?.textContent.trim()).toBe('Edit EO-2026-04');
        expect(FormTestingUtilities.findInput(dialog, 'supplierName')?.value).toBe('Example Offices Ltd.');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'documentNumber'), 'EO-2026-04a');
        FormTestingUtilities.click(dialog, 'Save draft');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PUT', url: `${BOOKKEEPING_BASE_URL}/expenses/${EXPENSE_IDS.draft}` });
        const saved: ExpenseModel = { ...DRAFT_EXPENSE, documentNumber: 'EO-2026-04a' };
        request.flush(toJson(saved));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...EXPENSE_PAGE, items: [saved] }));

        expect(findDialog()).toBeUndefined();
        expect(root.querySelector('[role="status"]')?.textContent.trim()).toBe('EO-2026-04a was saved.');
    });

    test('says when the expenses couldn\'t be loaded', async () => {
        const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
        await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(), [EXPENSES_PATH]: { status: 503 } });

        expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent.trim()).toBe('The books couldn\'t be loaded.');
    });
});