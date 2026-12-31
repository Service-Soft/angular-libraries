import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, InputSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FixedAssetDetailsModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNTS, BOOKKEEPING_BASE_URL, DESK_ASSET, FIXED_ASSET_IDS, FIXED_ASSET_PAGE, LAPTOP_ASSET, LAPTOP_SCHEDULE, LAPTOP_VALUE_CHANGES, OFFICE_EQUIPMENT, OFFICE_EQUIPMENT_ENTRIES, PAINTING_ASSET, toJson, VALUE_CHANGE_IDS } from '../fixtures/bookkeeping.fixtures';
import { FixedAssetsComponent } from './fixed-assets.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-fixed-assets [canManage]="canManage()" />',
    imports: [FixedAssetsComponent]
})
class HostComponent {
    readonly canManage: InputSignal<boolean> = input(true);
}

const FIXED_ASSETS_URL: string = `${BOOKKEEPING_BASE_URL}/fixed-assets`;

/**
 * The errors the ErrorHandler of the app got.
 */
let errors: unknown[];

/**
 * What the api answers in place of the answers of getAnswers.
 */
let changedAnswers: Record<string, FakeAnswer>;

// the books with the account of the office equipment the assets are on, the assets, and their schedules.
function getAnswers(): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/accounts`]: { status: 200, body: toJson([OFFICE_EQUIPMENT, ...ACCOUNTS]) },
        [`GET ${FIXED_ASSETS_URL}`]: { status: 200, body: toJson(FIXED_ASSET_PAGE) },
        [`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}`]: { status: 200, body: toJson(LAPTOP_ASSET) },
        [`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.desk}`]: { status: 200, body: toJson(DESK_ASSET) },
        [`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/schedule`]: { status: 200, body: toJson(LAPTOP_SCHEDULE) },
        [`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/value-changes`]: { status: 200, body: toJson(LAPTOP_VALUE_CHANGES) },
        [`GET ${BOOKKEEPING_BASE_URL}/entries`]: {
            status: 200,
            body: toJson({ items: OFFICE_EQUIPMENT_ENTRIES, totalAmount: OFFICE_EQUIPMENT_ENTRIES.length, debit: '80', credit: '140.46' })
        },
        ...changedAnswers
    };
}

async function render(canManage: boolean = true): Promise<[ComponentFixture<HostComponent>, HTMLElement, TestRequest[]]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentRef.setInput('canManage', canManage);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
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

/**
 * Waits for the question opened above a dialog, which has no form and no table.
 * @param below - The dialog below it.
 * @returns The question.
 */
async function waitForQuestion(below: HTMLDialogElement): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = findDialog();
        if (opened == undefined || opened === below) {
            throw new Error('No question opened.');
        }
        return opened;
    }, DIALOG_TIMEOUT);
}

// waits for a dialog to open, above the one given, and what it loads, like the options of its fields.
async function waitForDialog(fixture: ComponentFixture<HostComponent>, above?: HTMLDialogElement): Promise<HTMLDialogElement> {
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = findDialog();
        if (opened == undefined || opened === above) {
            throw new Error('No dialog opened.');
        }
        return opened;
    }, DIALOG_TIMEOUT);
    // answers what the dialog loads as it asks, without waiting for the fixture to be stable, which the chunks it loads
    // keep it from being in between
    await vi.waitFor(async () => {
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        HttpTestingUtilities.flushAll(TestBed.inject(HttpTestingController), getAnswers());
        TestBed.tick();
        if (dialog.querySelector('form input, table') == undefined) {
            throw new Error('The dialog isn\'t loaded yet.');
        }
    }, { timeout: DIALOG_TIMEOUT, interval: 50 });
    await BookkeepingTestingUtilities.settle(fixture, getAnswers());
    return dialog;
}

// opens the asset of a row, by the button of its first value.
async function openRow(fixture: ComponentFixture<HostComponent>, name: string): Promise<HTMLDialogElement> {
    const row: Element | undefined = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ui-table tbody tr')]
        .find(candidate => candidate.textContent.includes(name));
    row?.querySelector<HTMLButtonElement>('td button')?.click();
    return await waitForDialog(fixture);
}

// the items of the menu of the actions at the heading of the dialog of an asset.
function getMenuItems(dialog: HTMLDialogElement): string[] {
    return [...dialog.querySelectorAll<HTMLButtonElement>('ui-menu-item button')].map(button => button.textContent.trim());
}

function findMenuItem(dialog: HTMLDialogElement, label: string): HTMLButtonElement | undefined {
    return [...dialog.querySelectorAll<HTMLButtonElement>('ui-menu-item button')].find(button => button.textContent.trim() === label);
}

// the laptop as the api answers it with other values, like one that may be written up.
function changeLaptop(values: Partial<FixedAssetDetailsModel>): void {
    changedAnswers[`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}`] = { status: 200, body: toJson({ ...LAPTOP_ASSET, ...values }) };
    changedAnswers[`GET ${FIXED_ASSETS_URL}`] = { status: 200, body: toJson({ items: [{ ...LAPTOP_ASSET, ...values }], totalAmount: 1 }) };
}

async function submit(fixture: ComponentFixture<HostComponent>, dialog: HTMLDialogElement): Promise<void> {
    dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await BookkeepingTestingUtilities.render(fixture);
}

// the first dialog of a test loads the chunks of the dialog and of the fields of its form
describe('FixedAssetsComponent', { timeout: 15_000 }, () => {
    let removeModalDialogs: () => void;
    let removePopovers: () => void;

    beforeEach(() => {
        errors = [];
        changedAnswers = {};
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
    });

    test('shows the first page of the fixed assets with what they cost, have been depreciated and are still worth', async () => {
        const [, root, requests] = await render();

        expect(requests.filter(request => request.request.url === FIXED_ASSETS_URL).map(request => request.request.params.toString()))
            .toEqual(['page=1&limit=20']);
        expect(getRows(root)).toEqual([
            'Laptop 08/08/2024 €1,438.63 36 months €1,118.88 €319.75 In use',
            'Desk 03/10/2025 €850.00 156 months €87.20 €0.00 Disposed of on 06/30/2026'
        ]);
        expect([...root.querySelectorAll('ui-table-actions > button')].map(button => button.textContent.trim())).toEqual(['New fixed asset']);
        // an asset is never deleted
        expect(root.querySelectorAll('tbody button[aria-label^="Delete"]')).toHaveLength(0);
        expect(errors).toEqual([]);
    });

    test('opens an asset to read it, with its schedule, and corrects or disposes of it only while it is in use', async () => {
        const [fixture] = await render();

        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');
        expect(laptop.querySelector('h2')?.textContent.trim()).toBe('Fixed asset Laptop');
        expect(getMenuItems(laptop)).toEqual(['Depreciation schedule', 'Write-downs and write-ups', 'Correct', 'Write down', 'Dispose of']);
        expect(laptop.querySelector('button[type="submit"]')).toBeNull();
        FormTestingUtilities.click(laptop, 'Close');
        await vi.waitFor(() => {
            TestBed.tick();
            expect(findDialog()).toBeUndefined();
        });

        const desk: HTMLDialogElement = await openRow(fixture, 'Desk');
        expect(getMenuItems(desk)).toEqual(['Depreciation schedule', 'Write-downs and write-ups', 'Undo disposal']);
    });

    test('undoes the disposal of an asset once the user confirmed it', async () => {
        const [fixture] = await render();
        const desk: HTMLDialogElement = await openRow(fixture, 'Desk');

        findMenuItem(desk, 'Undo disposal')?.click();
        const question: HTMLDialogElement = await waitForQuestion(desk);
        expect(BookkeepingTestingUtilities.getText(question)).toContain('Undo this disposal?');
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        const url: string = `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.desk}/disposal/cancellation`;
        http.expectNone(url);
        FormTestingUtilities.click(question, 'Undo disposal');
        await BookkeepingTestingUtilities.render(fixture);
        expect(http.expectOne({ method: 'POST', url }).request.body).toEqual({});
    });

    test('shows the depreciation schedule of an asset, month by month', async () => {
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Depreciation schedule')?.click();
        const schedule: HTMLDialogElement = await waitForDialog(fixture, laptop);

        expect(BookkeepingTestingUtilities.getText(schedule.querySelector('h2'))).toBe('Depreciation schedule of Laptop');
        expect([...schedule.querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            '08/31/2024 €39.96 €39.96 €1,398.67',
            '09/30/2024 €39.96 €79.92 €1,358.71',
            '10/31/2024 €39.96 €119.88 €1,318.75'
        ]);
    });

    test('shows what a write-down and a write-up change in the schedule, in a column of its own', async () => {
        const [first, second, third] = LAPTOP_SCHEDULE;
        changedAnswers[`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/schedule`] = {
            status: 200,
            body: toJson([
                first,
                { ...second, extraordinary: '300', depreciated: '379.92', bookValue: '1058.71' },
                { ...third, amount: '31.14', extraordinary: '-100', depreciated: '311.06', bookValue: '1127.57' }
            ])
        };
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Depreciation schedule')?.click();
        const schedule: HTMLDialogElement = await waitForDialog(fixture, laptop);

        expect([...schedule.querySelectorAll('thead th')].map(header => BookkeepingTestingUtilities.getText(header)))
            .toEqual(['End of month', 'Depreciation', 'Change in value', 'Depreciated', 'Book value']);
        expect([...schedule.querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            '08/31/2024 €39.96 €39.96 €1,398.67',
            '09/30/2024 €39.96 -€300.00 €379.92 €1,058.71',
            '10/31/2024 €31.14 €100.00 €311.06 €1,127.57'
        ]);
    });

    test('writes an asset down on the day the user gives', async () => {
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Write down')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, laptop);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('when it is worth less for good');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'amount'), '100.5');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'date'), '11/20/2026');
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/value-changes` });
        expect(toJson(request.request.body)).toEqual({ kind: 'WRITE_DOWN', amount: '100.50', date: '2026-11-20T00:00:00.000Z' });
        expect(errors).toEqual([]);
    });

    test('records a write-down with the entry that posted it, whose amount and day it takes', async () => {
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Write down')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, laptop);
        const entry: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(dialog, 'Entry that posted it already');
        entry?.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }));
        await BookkeepingTestingUtilities.render(fixture);
        // neither the depreciation the api posted nor a purchase, which debits the account
        // but the empty option, as it may be left out
        const written: string = 'Entry 9 · 10/20/2026 · Laptop with a broken display';
        expect([...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim())).toEqual(['', written]);
        await BookkeepingTestingUtilities.choose(fixture, entry, written);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        expect(FormTestingUtilities.findInput(dialog, 'amount')?.value).toBe('100.5');
        expect(FormTestingUtilities.findInput(dialog, 'date')).toBeFalsy();
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/value-changes` });
        expect(toJson(request.request.body)).toEqual({ kind: 'WRITE_DOWN', amount: '100.50', entryId: VALUE_CHANGE_IDS.entry });
        expect(errors).toEqual([]);
    });

    test('writes an asset up once the api says it may be, and offers the entries that debit its account', async () => {
        changeLaptop({ canBeWrittenUp: true });
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Write up')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, laptop);
        const entry: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(dialog, 'Entry that posted it already');
        entry?.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }));
        await BookkeepingTestingUtilities.render(fixture);
        expect([...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim()))
            .toEqual(['', 'Entry 7 · 09/02/2026 · Desk lamp']);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'amount'), '50');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'date'), '12/01/2026');
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/value-changes` });
        expect(toJson(request.request.body)).toEqual({ kind: 'WRITE_UP', amount: '50.00', date: '2026-12-01T00:00:00.000Z' });
    });

    test('lists the write-downs and write-ups of an asset, and undoes one that stands after a question', async () => {
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Write-downs and write-ups')?.click();
        const list: HTMLDialogElement = await waitForDialog(fixture, laptop);
        const rows: string[] = [...list.querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row));
        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatch(/^10\/02\/2026 Write-down €150\.00 Undone on 10\/05\/2026/);
        expect(rows[1]).toBe('10/20/2026 Write-down €100.50 Undo');

        list.querySelector<HTMLButtonElement>('button[aria-label="Undo the Write-down of 10/20/2026"]')?.click();
        const question: HTMLDialogElement = await waitForQuestion(list);
        FormTestingUtilities.click(question, 'Undo');
        await BookkeepingTestingUtilities.render(fixture);

        TestBed.inject(HttpTestingController).expectOne({
            method: 'POST',
            url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/value-changes/${VALUE_CHANGE_IDS.writeDown}/cancellation`
        });
    });

    test('disposes of a goodwill only once the user says that its business was given up with it', async () => {
        changeLaptop({ name: 'Goodwill of a shop', leavesWithBusiness: true });
        const [fixture] = await render();
        const goodwill: HTMLDialogElement = await openRow(fixture, 'Goodwill');

        findMenuItem(goodwill, 'Dispose of')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, goodwill);
        const url: string = `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/disposal`;
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'date'), '12/01/2026');
        await submit(fixture, dialog);
        TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url });

        FormTestingUtilities.findInput(dialog, 'businessGivenUp')?.click();
        await submit(fixture, dialog);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url });
        expect(toJson(request.request.body)).toEqual({ date: '2026-12-01T00:00:00.000Z', businessGivenUp: true });
    });

    test('records a new asset on an asset account, which is the only kind the form offers', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New fixed asset');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);

        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Monitor');
        const account: HTMLInputElement | undefined = FormTestingUtilities.findLabelledCombobox(dialog, 'Account');
        if (account != undefined) {
            account.value = '';
            account.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward' }));
        }
        await BookkeepingTestingUtilities.render(fixture);
        expect([...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim()))
            .toEqual(['0410 Office equipment', '1200 Bank', '1360 Money in transit', '1400 Receivables']);
        await BookkeepingTestingUtilities.choose(fixture, account, '0410 Office equipment');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'acquisitionDate'), '11/03/2026');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'cost'), '249.9');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'usefulLifeMonths'), '36');
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: FIXED_ASSETS_URL });
        expect(toJson(request.request.body)).toEqual({
            name: 'Monitor',
            accountId: OFFICE_EQUIPMENT.id,
            acquisitionDate: '2026-11-03T00:00:00.000Z',
            cost: '249.90',
            usefulLifeMonths: 36
        });
    });

    test('records an asset that doesn\'t wear out without a useful life, also when one was entered before', async () => {
        const [fixture, root] = await render();
        FormTestingUtilities.click(root, 'New fixed asset');
        const dialog: HTMLDialogElement = await waitForDialog(fixture);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'name'), 'Painting');
        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(dialog, 'Account'), '0410 Office equipment');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'acquisitionDate'), '11/03/2026');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'cost'), '4000');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'usefulLifeMonths'), '36');

        FormTestingUtilities.findInput(dialog, 'doesNotWearOut')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        expect(FormTestingUtilities.findInput(dialog, 'usefulLifeMonths')).toBeNull();
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: FIXED_ASSETS_URL });
        expect(toJson(request.request.body)).toEqual({
            name: 'Painting',
            accountId: OFFICE_EQUIPMENT.id,
            acquisitionDate: '2026-11-03T00:00:00.000Z',
            cost: '4000.00',
            method: 'NONE'
        });
    });

    test('shows an asset that doesn\'t wear out without a schedule, and corrects it to one that does', async () => {
        changedAnswers[`GET ${FIXED_ASSETS_URL}`] = { status: 200, body: toJson({ items: [PAINTING_ASSET], totalAmount: 1 }) };
        changedAnswers[`GET ${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.painting}`] = { status: 200, body: toJson(PAINTING_ASSET) };
        const [fixture, root] = await render();
        expect(getRows(root)).toEqual(['Painting 05/20/2025 €4,000.00 Unlimited €0.00 €4,000.00 In use']);

        const painting: HTMLDialogElement = await openRow(fixture, 'Painting');
        expect(getMenuItems(painting)).toEqual(['Write-downs and write-ups', 'Correct', 'Write down', 'Dispose of']);
        findMenuItem(painting, 'Correct')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, painting);
        expect(FormTestingUtilities.findInput(dialog, 'doesNotWearOut')?.checked).toBe(true);
        FormTestingUtilities.findInput(dialog, 'doesNotWearOut')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        expect(FormTestingUtilities.findInput(dialog, 'usefulLifeMonths')?.required).toBe(true);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'usefulLifeMonths'), '180');
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.painting}/correction` });
        expect(toJson(request.request.body)).toEqual({
            name: 'Painting',
            accountId: OFFICE_EQUIPMENT.id,
            acquisitionDate: '2025-05-20T00:00:00.000Z',
            cost: '4000.00',
            usefulLifeMonths: 180
        });
    });

    test('disposes of an asset on the day the user gives', async () => {
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Dispose of')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, laptop);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('its book value left is posted onto the account');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'date'), '12/01/2026');
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/disposal` });
        expect(toJson(request.request.body)).toEqual({ date: '2026-12-01T00:00:00.000Z' });
    });

    test('corrects an asset by the one the form states, starting with its values', async () => {
        const [fixture] = await render();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');

        findMenuItem(laptop, 'Correct')?.click();
        const dialog: HTMLDialogElement = await waitForDialog(fixture, laptop);
        expect(FormTestingUtilities.findInput(dialog, 'usefulLifeMonths')?.value).toBe('36');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'usefulLifeMonths'), '60');
        await submit(fixture, dialog);

        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${FIXED_ASSETS_URL}/${FIXED_ASSET_IDS.laptop}/correction` });
        expect(toJson(request.request.body)).toEqual({
            name: 'Laptop',
            accountId: OFFICE_EQUIPMENT.id,
            acquisitionDate: '2024-08-08T00:00:00.000Z',
            cost: '1438.63',
            usefulLifeMonths: 60,
            expenseId: LAPTOP_ASSET.expenseId
        });
    });

    test('only shows the assets and their schedules without the permission to manage them', async () => {
        const [fixture, root] = await render(false);

        expect(root.querySelector('ui-table-actions button')).toBeNull();
        const laptop: HTMLDialogElement = await openRow(fixture, 'Laptop');
        expect(getMenuItems(laptop)).toEqual(['Depreciation schedule', 'Write-downs and write-ups']);
        // a checkbox has no readonly of its own
        expect([...laptop.querySelectorAll<HTMLInputElement>('input:not([type="hidden"], [aria-readonly="true"])')].filter(field => !field.readOnly && !field.disabled))
            .toEqual([]);
    });
});